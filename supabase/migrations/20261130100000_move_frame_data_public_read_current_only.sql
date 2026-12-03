-- 20261130100000 CANDIDATE (not applied to any database; applying to Dev/Prod needs separate approval).
-- F-1 (Security P0): policy "public read move frames" shows verified frames of published moves, but also frames of superseded
-- patches (valid_to_patch_id IS NOT NULL). The public app already filters current-patch rows (src/lib/character-detail-data.ts);
-- this makes the database enforce the same rule, so a direct API read cannot return superseded rows.
--
-- Scope: ONE policy on public.move_frame_data. No table, column, grant, function, or other policy is touched.
-- Dependencies: none (independent of 20261120115000 / 116000 / 117000 / 120000 / 20261126100000). It may be applied before or after
-- them; apply order between them is a deployment choice, each step needs its own approval.
-- Verified only on the isolated PG17.6: hides the superseded row for anon and authenticated; moves, move_commands and
-- get_public_entity_sources results are unchanged; the original policy is restored byte-equal by the rollback below.
-- Production pre-image (read-only catalog check 2026-11-30) is identical to the expected text below.
--
-- ROLLBACK (manual, restores the exact pre-image):
--   BEGIN;
--   DROP POLICY "public read move frames" ON public.move_frame_data;
--   CREATE POLICY "public read move frames" ON public.move_frame_data FOR SELECT TO public
--     USING ((verification_status = 'verified'::text) AND (EXISTS (SELECT 1 FROM public.moves m
--             WHERE m.id = move_frame_data.move_id AND m.status = 'published'::text)));
--   COMMIT;
BEGIN;
SET LOCAL lock_timeout = '5s';

-- Preflight: abort unless the live policy is exactly the known pre-image (whitespace-insensitive) and still a SELECT policy for PUBLIC.
DO $preflight$
DECLARE
  live text;
BEGIN
  SELECT regexp_replace(pg_catalog.pg_get_expr(pol.polqual, pol.polrelid), '\s+', ' ', 'g')
    INTO live
    FROM pg_catalog.pg_policy pol
   WHERE pol.polrelid = 'public.move_frame_data'::regclass
     AND pol.polname = 'public read move frames'
     AND pol.polcmd = 'r'
     AND pol.polroles = ARRAY[0::oid];
  IF live IS NULL THEN
    RAISE EXCEPTION 'move_frame_data_policy_missing_or_not_public_select: abort';
  END IF;
  IF live IS DISTINCT FROM '((verification_status = ''verified''::text) AND (EXISTS ( SELECT 1 FROM moves m WHERE ((m.id = move_frame_data.move_id) AND (m.status = ''published''::text)))))' THEN
    RAISE EXCEPTION 'move_frame_data_policy_differs_from_expected_pre_image: abort';
  END IF;
END;
$preflight$;

DROP POLICY "public read move frames" ON public.move_frame_data;
CREATE POLICY "public read move frames" ON public.move_frame_data
  FOR SELECT TO public
  USING (
    verification_status = 'verified'::text
    AND valid_to_patch_id IS NULL
    AND EXISTS (SELECT 1 FROM public.moves m WHERE m.id = move_frame_data.move_id AND m.status = 'published'::text)
  );

-- Postcondition: the new policy exists exactly once and hides superseded rows.
DO $post$
BEGIN
  IF (SELECT count(*) FROM pg_catalog.pg_policy WHERE polrelid = 'public.move_frame_data'::regclass AND polname = 'public read move frames') <> 1 THEN
    RAISE EXCEPTION 'move_frame_data_policy_postcondition_failed: abort';
  END IF;
  IF pg_catalog.pg_get_expr((SELECT polqual FROM pg_catalog.pg_policy WHERE polrelid = 'public.move_frame_data'::regclass AND polname = 'public read move frames'), 'public.move_frame_data'::regclass) NOT LIKE '%valid_to_patch_id IS NULL%' THEN
    RAISE EXCEPTION 'move_frame_data_policy_postcondition_failed: abort';
  END IF;
END;
$post$;

COMMIT;
