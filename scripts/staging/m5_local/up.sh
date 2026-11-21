set -e
D=/tmp/p5/local/data; rm -rf $D; initdb -D $D -U postgres -A trust >/dev/null
pg_ctl -D $D -o "-p 55432 -k /tmp/p5/local -c listen_addresses=''" -l /tmp/p5/local/pg.log start >/dev/null
sleep 2
P="psql -h /tmp/p5/local -p 55432 -U postgres -v ON_ERROR_STOP=1 -q"
$P -c "create database p5" ; P="$P -d p5"
$P -f /tmp/p5/local/stub.sql
for f in "$@"; do echo "apply $f"; $P -f $f; done
