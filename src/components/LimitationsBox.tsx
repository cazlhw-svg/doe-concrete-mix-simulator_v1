export function LimitationsBox() {
  return (
    <aside className="limitations-box" aria-label="Educational limitations and safety notice">
      <strong>Educational &amp; Portfolio Simulator — Not for Construction Batching:</strong>{' '}
      This tool uses summarised public references to BRE BR 331 (1997) and EN 206 Table F.1, plus
      clearly labeled surrogate curves for copyrighted charts (BR 331 Fig. 4 &amp; Fig. 6), UK/EU
      ICE embodied-carbon midpoints, and editable placeholder HKD unit rates. Before specifying or
      batching real structural concrete in Hong Kong, verify all values against official standards
      (BS 8500-1, HK BD CoP 2013/2020, CS1:2010, HyD SDM/CEDD GS), current supplier material test
      certificates, and physical laboratory trial mixes. Runs 100% locally in your browser with zero
      data collection, cookies, or external scripts.
    </aside>
  );
}
