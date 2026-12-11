#!/usr/bin/env bash
# Seed the demo reader's inbox on gnoland-1 and measure a Dismiss refund.
# Uses only the deployer key; the reader holds no mainnet GNOT, so every
# notice is sent by the deployer. Circle.Create notifies every member, the
# deployer included, and the refund check dismisses the deployer's copy.
#
# usage: GNOKEY=/path/to/gnokey-v1.8.1 spikes/seed-mainnet.sh [notices|circle]
# "notices" needs only crier/v3; "circle" needs circle/v3. No argument runs both.
set -uo pipefail
K=${GNOKEY:-gnokey}
H=${GNOHOME:-.gnokey}
R=https://rpc.gno.land:443
A=g1ck7n9fkmt6mqgl9mvkudsc9lplt6jcx3taqjtn
READER=g12q2afaqm4vleftd4zku4l2dk6scgn7fx3zrd2p
CRIER=gno.land/r/$A/crier/v3

bal() { $K query "bank/balances/$1" -remote $R | sed -n 's/^data: "\([0-9]*\)ugnot"/\1/p'; }

# call <pkgpath> <func> args... : simulate for gas, add 10%, broadcast.
call() {
  local pkg=$1 fn=$2; shift 2
  local a=(); for x in "$@"; do a+=(-args "$x"); done
  local sim g f
  sim=$(echo "" | $K maketx call --home $H -insecure-password-stdin -pkgpath "$pkg" -func "$fn" "${a[@]}" \
    -gas-fee 100000ugnot -gas-wanted 60000000 -max-deposit 5000000ugnot \
    -chainid gnoland-1 -remote $R -simulate only -broadcast crier-deployer 2>&1)
  g=$(echo "$sim" | sed -n 's/.*with 5% margin: \([0-9]*\)).*/\1/p')
  if [ -z "$g" ]; then echo "SIMULATE FAILED $fn"; echo "$sim" | grep -E "Data:|panic|Error" | head -5; return 1; fi
  g=$((g * 11 / 10)); f=$(((g + 999) / 1000))
  echo "${pkg##*/}.$fn $* (gas-wanted $g, fee ${f}ugnot)"
  echo "" | $K maketx call --home $H -insecure-password-stdin -pkgpath "$pkg" -func "$fn" "${a[@]}" \
    -gas-fee ${f}ugnot -gas-wanted $g -max-deposit 5000000ugnot \
    -chainid gnoland-1 -remote $R -broadcast crier-deployer 2>&1 |
    grep -E "OK!|GAS USED|HEIGHT|STORAGE|TOTAL|TX HASH|Data:" | sed 's/^/  /'
  sleep 4
}

step=${1:-all}

if [ "$step" != circle ]; then
echo "== Seed the demo reader's inbox"
call $CRIER Notify "$READER" info "Crier is live on mainnet" \
  "Same realm path as on onyx-1. Dismiss a notice to get its storage deposit back." "/r/$A/crier/v3"
call $CRIER Notify "$READER" info "Get notices in Telegram" \
  "Bind a chat with BindChannel and the bridge forwards every new notice." "/r/$A/crier/v3\$help&func=BindChannel"
fi
[ "$step" = notices ] && exit 0

call gno.land/r/$A/circle/v3 Create "Weekend circle" 250000 "$READER,$A"

echo "== Refund check: the deployer dismisses its own circle notice"
nid=$($K query vm/qeval -data "$CRIER.Render(\"inbox/$A\")" -remote $R |
  grep -oE 'name=\\"id\\" type=\\"number\\" value=\\"[0-9]+' | grep -oE '[0-9]+$' | head -1)
echo "notice id: $nid"
b0=$(bal $A)
call $CRIER Dismiss "$nid"
b1=$(bal $A)
echo "deployer balance: $b0 -> $b1 (delta $((b1 - b0)) ugnot, fee included)"
