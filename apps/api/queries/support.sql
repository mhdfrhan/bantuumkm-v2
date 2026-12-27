-- name: ListTickets :many
SELECT id, number, title, category, status, created_at, important FROM support_tickets WHERE tenant_id = $1 AND business_id = $2 ORDER BY updated_at DESC, id LIMIT 200;

-- name: FindTicket :one
SELECT id, number, title, category, status, created_at, important FROM support_tickets WHERE tenant_id = $1 AND business_id = $2 AND id = $3;

-- name: ListTicketMessages :many
SELECT ticket_id, id, created_at, sender, author_name, body FROM support_messages WHERE tenant_id = $1 AND ticket_id = ANY(sqlc.arg(tickets)::uuid[]) ORDER BY created_at, id;

-- name: ListOffers :many
SELECT * FROM custom_offers WHERE tenant_id = $1 AND ticket_id = ANY(sqlc.arg(tickets)::uuid[]);

-- name: WaitingOffers :many
SELECT o.* FROM custom_offers o JOIN support_tickets t ON t.tenant_id = o.tenant_id AND t.id = o.ticket_id
WHERE o.tenant_id = $1 AND t.business_id = $2 AND o.prepaid AND (o.status = 'trying' OR (o.status IN ('offered', 'awaiting') AND o.expires_at > now()));

-- name: CountTickets :one
SELECT count(*) FROM support_tickets WHERE tenant_id = $1;

-- name: CountOpenTickets :one
SELECT count(*) FROM support_tickets WHERE tenant_id = $1 AND status <> 'done' AND invoice_id IS NULL;

-- name: CountCustomerMessages :one
SELECT count(*) FROM support_messages WHERE tenant_id = $1 AND sender = 'customer' AND created_at > now() - interval '1 day';

-- name: InsertTicket :exec
INSERT INTO support_tickets (tenant_id, id, business_id, number, title, category, invoice_id, important) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: InsertTicketMessage :exec
INSERT INTO support_messages (tenant_id, ticket_id, sender, author_id, author_name, body) VALUES ($1, $2, $3, $4, $5, $6);

-- name: TouchTicket :execrows
UPDATE support_tickets SET status = $3, updated_at = now() WHERE tenant_id = $1 AND id = $2;

-- name: ListAnnouncements :many
SELECT id, title, body, important FROM announcements WHERE is_on AND starts_at <= now() AND ends_at > now() AND (groups = '{}' OR sqlc.arg(group_id)::text = ANY(groups)) ORDER BY important DESC, starts_at DESC LIMIT 5;

-- name: ListSetups :many
SELECT * FROM setup_sessions WHERE tenant_id = $1 AND ticket_id = ANY(sqlc.arg(tickets)::uuid[]) ORDER BY ticket_id, number;

-- name: CountOpenSetups :one
SELECT count(*) FROM setup_sessions WHERE tenant_id = $1 AND ticket_id = $2 AND status NOT IN ('done', 'cancelled');

-- name: InsertSetups :exec
INSERT INTO setup_sessions (tenant_id, business_id, ticket_id, invoice_id, number) SELECT $1, $2, $3, sqlc.narg(invoice_id), n FROM generate_series(1, sqlc.arg(count)::int) n;

-- name: CancelSetups :execrows
UPDATE setup_sessions SET status = 'cancelled', options = '{}', version = version + 1 WHERE tenant_id = $1 AND invoice_id = $2 AND status NOT IN ('done', 'cancelled');

-- name: CustomerSetup :execrows
UPDATE setup_sessions SET status = $4, options = $5, starts_at = $6, moved = $7, again = $8, refund_at = $9, version = version + 1 WHERE tenant_id = $1 AND id = $2 AND version = $3;

-- name: TeamSetup :execrows
UPDATE setup_sessions SET status = $4, options = $5, starts_at = $6, assignee = $7, assignee_name = $8, ticks = $9, note = $10, moved = $11, refund_at = $12, finished_at = $13, version = version + 1 WHERE tenant_id = $1 AND id = $2 AND version = $3;

-- name: FindTeamSetup :one
SELECT * FROM setup_sessions WHERE id = $1 FOR UPDATE;

-- name: MarkTicket :exec
UPDATE support_tickets SET status = $3, important = $4, updated_at = now() WHERE tenant_id = $1 AND id = $2;

-- name: WaitingSetups :many
SELECT * FROM setup_sessions WHERE tenant_id = $1 AND business_id = $2 AND (status IN ('choosing', 'offered', 'checking') OR (status = 'set' AND starts_at BETWEEN now() - interval '1 hour' AND now() + interval '1 day')) ORDER BY number LIMIT 5;
