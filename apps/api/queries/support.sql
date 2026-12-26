-- name: ListTickets :many
SELECT id, number, title, category, status, created_at, important FROM support_tickets WHERE tenant_id = $1 AND business_id = $2 ORDER BY updated_at DESC, id LIMIT 200;

-- name: FindTicket :one
SELECT id, number, title, category, status, created_at, important FROM support_tickets WHERE tenant_id = $1 AND business_id = $2 AND id = $3;

-- name: ListTicketMessages :many
SELECT ticket_id, id, created_at, sender, author_name, body FROM support_messages WHERE tenant_id = $1 AND ticket_id = ANY(sqlc.arg(tickets)::uuid[]) ORDER BY created_at, id;

-- name: ListOffers :many
SELECT * FROM custom_offers WHERE tenant_id = $1 AND ticket_id = ANY(sqlc.arg(tickets)::uuid[]);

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
