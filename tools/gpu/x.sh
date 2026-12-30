node tools/gpu/past.mjs shots/past4 wood:2
for w in past none; do INFERNO_ADDRESS="&without=$w" node tools/strip.mjs slaughter --out shots/s4-$w --port 5381 --w 1600 --from "s.time>12" --secs 12 --film; done
