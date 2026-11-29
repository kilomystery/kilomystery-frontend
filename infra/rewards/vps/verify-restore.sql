DO $check$
BEGIN
  IF NOT EXISTS (SELECT FROM rewards_environment WHERE singleton AND environment='local' AND shop IS NULL)
     OR NOT EXISTS (SELECT FROM rewards_campaigns WHERE edition=1 AND state='draft' AND grams=0 AND authorized_at IS NULL)
     OR EXISTS (SELECT FROM rewards_orders UNION ALL SELECT FROM rewards_tickets UNION ALL SELECT FROM rewards_events)
     OR (SELECT count(*) FROM pg_trigger WHERE NOT tgisinternal
          AND tgname IN ('rewards_movements_immutable','rewards_audit_immutable','rewards_snapshots_immutable')) <> 3 THEN
    RAISE EXCEPTION 'Identità, registro o vincoli inattesi nel ripristino';
  END IF;
END
$check$;
