package db

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
)

// Listen memegang satu sambungan di luar kumpulan sambungan biasa, lalu menunggu tanda dari database sampai sambungannya putus.
// ready dipanggil begitu tandanya mulai terdengar. check adalah jeda memastikan sambungan yang diam masih hidup.
func (d *DB) Listen(ctx context.Context, channel string, check time.Duration, ready func(), got func(payload string)) error {
	conn, err := pgx.ConnectConfig(ctx, d.pool.Config().ConnConfig)
	if err != nil {
		return err
	}
	defer func() {
		c, cancel := context.WithTimeout(context.WithoutCancel(ctx), time.Second)
		defer cancel()
		_ = conn.Close(c)
	}()
	if _, err = conn.Exec(ctx, "LISTEN "+pgx.Identifier{channel}.Sanitize()); err != nil {
		return err
	}
	ready()
	for {
		wait, cancel := context.WithTimeout(ctx, check)
		n, err := conn.WaitForNotification(wait)
		cancel()
		switch {
		case err == nil:
			got(n.Payload)
		case ctx.Err() != nil:
			return ctx.Err()
		case errors.Is(err, context.DeadlineExceeded) && !conn.IsClosed():
			ping, stop := context.WithTimeout(ctx, 5*time.Second)
			err = conn.Ping(ping)
			stop()
			if err != nil {
				return err
			}
		default:
			return err
		}
	}
}
