/** Three offset ledger planes on an isometric grid. */
export function Art() {
  return (
    <svg className="art" aria-hidden="true" viewBox="0 0 510 380" fill="none">
      <defs>
        <pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".9" fill="currentColor" opacity=".2" />
        </pattern>
        <linearGradient id="face" x1="0" x2="1" y1="0" y2=".55">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#e7e1ff" />
        </linearGradient>
        <linearGradient id="edge">
          <stop stopColor="#a596ff" />
          <stop offset=".5" stopColor="#6946f7" />
          <stop offset="1" stopColor="#4122bd" />
        </linearGradient>
        <linearGradient id="selected">
          <stop stopColor="#957aff" />
          <stop offset="1" stopColor="#5727ed" />
        </linearGradient>
      </defs>
      <path fill="url(#dots)" d="M0 0h510v380H0z" />
      <g stroke="#9984ef" strokeWidth=".8" opacity=".5">
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={'M20 ' + (100 + i * 50) + 'l460 -220 M20 ' + (85 + i * 50) + 'l460 220'} />
        ))}
      </g>
      {[
        [35, 49],
        [470, 300],
        [92, 330],
        [424, 33],
      ].map(([x, y]) => (
        <path key={x} d={'M' + x + ' ' + y + 'h10m-5 -5v10'} stroke="#a18dea" strokeWidth="1.5" />
      ))}
      <path d="M105 126v135m178-117v207m113-236v143" stroke="#9782fb" strokeDasharray="4 4" />
      {[2, 1, 0].map((i) => (
        <g key={i} transform={'translate(242 ' + (24 + i * 61) + ')'}>
          <path
            d="M-169 89v9q0 6 8 10l177 89q11 5 22 0l152-76q7-4 7-10v-8"
            fill="url(#edge)"
            stroke="#5e3bd6"
          />
          <g transform="matrix(1 .5 -1 .5 0 0)">
            <rect width="205" height="177" rx="14" fill="url(#face)" stroke="#765cde" strokeWidth="1.4" />
            <rect x="14" y="14" width="177" height="26" rx="5" fill="url(#selected)" />
            {[24, 34, 44].map((x) => (
              <circle key={x} cx={x} cy="27" r="2.5" fill="#fff" />
            ))}
            <path stroke="white" strokeWidth="3" strokeLinecap="round" d="M154 26h25" />
            {[0, 1, 2, 3].map((j) => (
              <g key={j} transform={'translate(15 ' + (49 + j * 29) + ')'}>
                <rect
                  width="175"
                  height="23"
                  rx="4"
                  fill={j === 2 ? '#dfd6ff' : '#fff'}
                  stroke="#b3a3fb"
                  strokeDasharray={j === 2 ? '4 3' : ''}
                />
                <rect fill="#9b83ff" x="8" y="7" width="9" height="9" rx="2" />
                <path
                  d="M27 11h43m16 0h20m14 0h16"
                  stroke="#c1b5fb"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <path d="m153 11 4 4 8-8" stroke="#7049e8" strokeWidth="2.5" />
              </g>
            ))}
            {!i && (
              <g transform="translate(-22 80)">
                <rect y="7" width="178" height="28" rx="5" fill="#4020c6" />
                <rect width="178" height="28" rx="5" fill="url(#selected)" />
                <path
                  stroke="#fff"
                  strokeWidth="4"
                  strokeLinecap="round"
                  d="M12 14h6m14 0h35m18 0h22m13 0h10"
                />
                <path d="m151 9 10 10m-10 0 10-10" stroke="#fff" strokeWidth="3" />
              </g>
            )}
          </g>
        </g>
      ))}
      <path d="M220 191h178l34-34" stroke="#7251db" strokeDasharray="3 3" />
      <circle cx="220" cy="191" r="4" fill="#fff" stroke="#6941e8" strokeWidth="2" />
      <g transform="translate(410 126)">
        <rect width="78" height="29" rx="6" fill="var(--paper)" stroke="#8d6df6" />
        <text x="39" y="19" textAnchor="middle" fontSize="12" fontFamily="monospace" fill="var(--accent)">
          OP / 42
        </text>
      </g>
    </svg>
  )
}
