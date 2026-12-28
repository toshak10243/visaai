-- Reference rows copied from backend/scripts/migrations. No user data.
INSERT INTO document_checklist_rules(id,code,document_type,requirement,rule_version)
VALUES(gen_random_uuid(),'planning-passport','passport','recommended','planning-20261214'),(gen_random_uuid(),'planning-transcript','transcript','recommended','planning-20261214'),(gen_random_uuid(),'planning-resume','resume','recommended','planning-20261214') ON CONFLICT(code) DO NOTHING;
INSERT INTO discovery_configuration(id,weights) VALUES(1,'{"academic":30,"relevance":25,"budget":20,"english":10,"destination":10,"timing":5}') ON CONFLICT DO NOTHING;
INSERT INTO discovery_maintenance_configuration(id)VALUES(1) ON CONFLICT DO NOTHING;
