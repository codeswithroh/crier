#!/usr/bin/env bash
# Storage-deposit refund spike on Onyx.
# A notice's deposit is paid by the sender's tx; does Dismiss refund it to the reader?
set -euo pipefail
K=${GNOKEY:-gnokey}
H=${GNOHOME:-.gnokey}
R=https://rpc.onyx.testnets.gno.land:443
PKG=gno.land/r/g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn/crier
SENDER=g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn
READER=g12q2afaqm4vleftd4zku4l2dk6scgn7fx3zrd2p
FEE=100000 # ugnot, fixed so balance deltas are fee + deposit only

bal() { $K query "bank/balances/$1" -remote $R | sed -n 's/^data: "\([0-9]*\)ugnot"/\1/p'; }
call() { # key func args...
  local key=$1 fn=$2; shift 2
  local a=(); for x in "$@"; do a+=(-args "$x"); done
  echo "" | $K maketx call --home $H -insecure-password-stdin -pkgpath $PKG -func "$fn" "${a[@]}" \
    -gas-fee ${FEE}ugnot -gas-wanted 10000000 -max-deposit 10000000ugnot \
    -chainid onyx-1 -remote $R -broadcast "$key" 2>&1 | grep -E "OK!|STORAGE|TOTAL|TX HASH|Data:|^\(" || true; sleep 6
}

s0=$(bal $SENDER); r0=$(bal $READER)
echo "== Notify (sender pays)"
call crier-deployer Notify $READER info "Refund spike" "Dismiss me and check your balance" ""
s1=$(bal $SENDER)
echo "sender delta: $((s1 - s0)) ugnot (fee $FEE)"
echo "deposit locked by Notify: $((s0 - s1 - FEE)) ugnot"

id=$($K query vm/qeval -data "$PKG.Unread(\"$READER\")" -remote $R | sed -n 's/^data: (\([0-9]*\) int)/\1/p')
echo "reader unread: $id"
nid=$($K query vm/qeval -data "$PKG.Render(\"inbox/$READER\")" -remote $R | grep -oE 'name=\\"id\\" type=\\"number\\" value=\\"[0-9]+' | grep -oE '[0-9]+$' | head -1)
echo "notice id: $nid"

echo "== Dismiss (reader)"
call crier-reader Dismiss "$nid"
r1=$(bal $READER)
echo "reader delta: $((r1 - r0)) ugnot (fee $FEE)"
echo "refund received by reader: $((r1 - r0 + FEE)) ugnot"
