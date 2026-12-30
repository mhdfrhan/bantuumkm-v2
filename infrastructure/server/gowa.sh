#!/bin/sh
# Menyalakan penghubung WA. GOWA menyimpan isi chat dan tidak bisa disuruh berhenti, jadi yang lebih dari 5 menit dibuang tiap menit.
# Nomor yang tersambung ada di tabel devices, jadi tidak ikut terbuang.
set -eu
umask 077
bersihkan() {
  while sleep 60; do
    [ -f storages/chatstorage.db ] || continue
    sqlite3 -bail -cmd '.timeout 5000' storages/chatstorage.db "PRAGMA secure_delete=ON; BEGIN IMMEDIATE;
      DELETE FROM message_edits WHERE created_at < datetime('now', '-5 minutes');
      DELETE FROM message_reactions WHERE created_at < datetime('now', '-5 minutes');
      DELETE FROM poll_definitions WHERE created_at < datetime('now', '-5 minutes');
      DELETE FROM messages WHERE created_at < datetime('now', '-5 minutes');
      DELETE FROM chats WHERE updated_at < datetime('now', '-5 minutes');
      COMMIT; PRAGMA wal_checkpoint(TRUNCATE);" > /dev/null || echo "isi chat belum terbuang, dicoba lagi semenit lagi" >&2
  done
}
bersihkan &
exec gowa rest
