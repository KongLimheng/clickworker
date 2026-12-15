export default function TechBanner() {
  return (
    <section
      id="tech-banner"
      className="relative overflow-hidden bg-cwNavy border-b border-slate-800 py-12 sm:py-16"
    >
      <div className="absolute -top-20 left-1/4 w-96 h-96 bg-cwBlue/20 rounded-full blur-3xl pointer-events-none" />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-sky-200 text-[11px] font-extrabold uppercase tracking-wider mb-3">
            <i className="fa-solid fa-microchip" />
            <span data-i18n="tb_eyebrow">Built for tech hiring</span>
          </div>
          <h2 className="font-display font-extrabold text-2xl sm:text-4xl text-white tracking-tight">
            <i className="fa-solid fa-code-branch h-icon" aria-hidden="true" />
            <span data-i18n="tb_title">From code to hire in one connected pipeline</span>
          </h2>
          <p className="text-sm sm:text-base text-slate-300 mt-3" data-i18n="tb_sub">
            Measure real skills, let AI match the right talent, then move every candidate through your cloud
            ATS.
          </p>
        </div>
        <svg
          viewBox="0 0 1200 430"
          className="w-full h-auto"
          role="img"
          aria-label="Illustration: AI skill matching connects tech talent to jobs and moves candidates through the ATS pipeline"
        >
          <defs>
            <linearGradient id="tbBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#0a1a36" />
              <stop offset="1" stopColor="#0b2a55" />
            </linearGradient>
            <pattern id="tbDots" width="22" height="22" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.2" fill="#38bdf8" fillOpacity=".22" />
            </pattern>
          </defs>
          <rect width="1200" height="430" rx="28" fill="url(#tbBg)" />
          <rect width="1200" height="430" rx="28" fill="url(#tbDots)" />
          <rect
            x="0.75"
            y="0.75"
            width="1198.5"
            height="428.5"
            rx="27.5"
            fill="none"
            stroke="#38bdf8"
            strokeOpacity=".25"
          />
          <g className="tb-float">
            <rect
              x="40"
              y="52"
              width="360"
              height="300"
              rx="16"
              fill="#071428"
              stroke="#38bdf8"
              strokeOpacity=".35"
            />
            <rect x="40" y="52" width="360" height="34" rx="16" fill="#0d213f" />
            <rect x="40" y="70" width="360" height="16" fill="#0d213f" />
            <circle cx="62" cy="69" r="5" fill="#ff5f56" />
            <circle cx="80" cy="69" r="5" fill="#ffbd2e" />
            <circle cx="98" cy="69" r="5" fill="#27c93f" />
            <text x="130" y="73" fontSize="11" fill="#94a3b8" fontFamily="ui-monospace,Menlo,monospace">
              match_engine.py
            </text>
            <text
              style={{ whiteSpace: 'pre' } as React.CSSProperties}
              x="64"
              y="148"
              fontFamily="ui-monospace,Menlo,monospace"
              fontSize="14"
            >
              <tspan fill="#f472b6">def</tspan>
              <tspan fill="#7dd3fc" dx="6">
                match
              </tspan>
              <tspan fill="#cbd5e1" dx="6">
                (talent, job):
              </tspan>
            </text>
            <text
              style={{ whiteSpace: 'pre' } as React.CSSProperties}
              x="64"
              y="176"
              fontFamily="ui-monospace,Menlo,monospace"
              fontSize="14"
            >
              <tspan fill="#a5b4fc">{' skills'}</tspan>
              <tspan fill="#cbd5e1" dx="6">
                =
              </tspan>
              <tspan fill="#86efac" dx="6">
                ai.measure(talent)
              </tspan>
            </text>
            <text
              style={{ whiteSpace: 'pre' } as React.CSSProperties}
              x="64"
              y="204"
              fontFamily="ui-monospace,Menlo,monospace"
              fontSize="14"
            >
              <tspan fill="#a5b4fc">{' score'}</tspan>
              <tspan fill="#cbd5e1" dx="6">
                =
              </tspan>
              <tspan fill="#fde68a" dx="6">
                fit(skills, job)
              </tspan>
            </text>
            <text
              style={{ whiteSpace: 'pre' } as React.CSSProperties}
              x="64"
              y="232"
              fontFamily="ui-monospace,Menlo,monospace"
              fontSize="14"
            >
              <tspan fill="#f472b6">{' if'}</tspan>
              <tspan fill="#7dd3fc" dx="6">
                score
              </tspan>
              <tspan fill="#cbd5e1" dx="6">
                {'> 0.9:'}
              </tspan>
            </text>
            <text
              style={{ whiteSpace: 'pre' } as React.CSSProperties}
              x="64"
              y="260"
              fontFamily="ui-monospace,Menlo,monospace"
              fontSize="14"
            >
              <tspan fill="#f472b6">{' return'}</tspan>
              <tspan fill="#86efac" dx="6">
                {'"HIRE"'}
              </tspan>
              <tspan fill="#cbd5e1" dx="6" />
            </text>
            <rect
              x="64"
              y="300"
              width="150"
              height="30"
              rx="15"
              fill="#34d399"
              fillOpacity=".15"
              stroke="#34d399"
              strokeOpacity=".6"
            />
            <text
              x="139"
              y="320"
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill="#34d399"
              fontFamily="Inter,sans-serif"
            >
              ✓ Skills verified
            </text>
          </g>
          <text
            x="220"
            y="392"
            textAnchor="middle"
            fontSize="12"
            fontWeight="700"
            fill="#7dd3fc"
            fontFamily="Inter,sans-serif"
            letterSpacing="1.5"
          >
            MEASURE SKILLS
          </text>
          <line
            x1="600"
            y1="232"
            x2="470"
            y2="150"
            stroke="#38bdf8"
            strokeOpacity=".55"
            strokeWidth="1.6"
            strokeDasharray="4 5"
          >
            <animate attributeName="stroke-dashoffset" from="18" to="0" dur="1.6s" repeatCount="indefinite" />
          </line>
          <line
            x1="600"
            y1="232"
            x2="730"
            y2="150"
            stroke="#a78bfa"
            strokeOpacity=".55"
            strokeWidth="1.6"
            strokeDasharray="4 5"
          >
            <animate attributeName="stroke-dashoffset" from="18" to="0" dur="1.6s" repeatCount="indefinite" />
          </line>
          <line
            x1="600"
            y1="232"
            x2="455"
            y2="300"
            stroke="#fbbf24"
            strokeOpacity=".55"
            strokeWidth="1.6"
            strokeDasharray="4 5"
          >
            <animate attributeName="stroke-dashoffset" from="18" to="0" dur="1.6s" repeatCount="indefinite" />
          </line>
          <line
            x1="600"
            y1="232"
            x2="745"
            y2="300"
            stroke="#34d399"
            strokeOpacity=".55"
            strokeWidth="1.6"
            strokeDasharray="4 5"
          >
            <animate attributeName="stroke-dashoffset" from="18" to="0" dur="1.6s" repeatCount="indefinite" />
          </line>
          <line
            x1="600"
            y1="232"
            x2="600"
            y2="340"
            stroke="#f472b6"
            strokeOpacity=".55"
            strokeWidth="1.6"
            strokeDasharray="4 5"
          >
            <animate attributeName="stroke-dashoffset" from="18" to="0" dur="1.6s" repeatCount="indefinite" />
          </line>
          <circle cx="470" cy="150" r="26" fill="#0f2547" stroke="#38bdf8" strokeWidth="1.6" />
          <g>
            <circle cx="470" cy="146" r="8" fill="#38bdf8" />
            <path d="M456 166a14 12 0 0 1 28 0z" fill="#38bdf8" />
          </g>
          <rect
            x="443"
            y="180"
            width="54"
            height="17"
            rx="8.5"
            fill="#38bdf8"
            fillOpacity=".18"
            stroke="#38bdf8"
            strokeOpacity=".6"
          />
          <text
            x="470"
            y="192"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            fill="#38bdf8"
            fontFamily="Inter,sans-serif"
          >
            React
          </text>
          <circle cx="730" cy="150" r="26" fill="#0f2547" stroke="#a78bfa" strokeWidth="1.6" />
          <g>
            <circle cx="730" cy="146" r="8" fill="#a78bfa" />
            <path d="M716 166a14 12 0 0 1 28 0z" fill="#a78bfa" />
          </g>
          <rect
            x="703"
            y="180"
            width="54"
            height="17"
            rx="8.5"
            fill="#a78bfa"
            fillOpacity=".18"
            stroke="#a78bfa"
            strokeOpacity=".6"
          />
          <text
            x="730"
            y="192"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            fill="#a78bfa"
            fontFamily="Inter,sans-serif"
          >
            Cloud
          </text>
          <circle cx="455" cy="300" r="26" fill="#0f2547" stroke="#fbbf24" strokeWidth="1.6" />
          <g>
            <circle cx="455" cy="296" r="8" fill="#fbbf24" />
            <path d="M441 316a14 12 0 0 1 28 0z" fill="#fbbf24" />
          </g>
          <rect
            x="428"
            y="330"
            width="54"
            height="17"
            rx="8.5"
            fill="#fbbf24"
            fillOpacity=".18"
            stroke="#fbbf24"
            strokeOpacity=".6"
          />
          <text
            x="455"
            y="342"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            fill="#fbbf24"
            fontFamily="Inter,sans-serif"
          >
            SQL
          </text>
          <circle cx="745" cy="300" r="26" fill="#0f2547" stroke="#34d399" strokeWidth="1.6" />
          <g>
            <circle cx="745" cy="296" r="8" fill="#34d399" />
            <path d="M731 316a14 12 0 0 1 28 0z" fill="#34d399" />
          </g>
          <rect
            x="718"
            y="330"
            width="54"
            height="17"
            rx="8.5"
            fill="#34d399"
            fillOpacity=".18"
            stroke="#34d399"
            strokeOpacity=".6"
          />
          <text
            x="745"
            y="342"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            fill="#34d399"
            fontFamily="Inter,sans-serif"
          >
            AutoCAD
          </text>
          <circle cx="600" cy="340" r="26" fill="#0f2547" stroke="#f472b6" strokeWidth="1.6" />
          <g>
            <circle cx="600" cy="336" r="8" fill="#f472b6" />
            <path d="M586 356a14 12 0 0 1 28 0z" fill="#f472b6" />
          </g>
          <rect
            x="573"
            y="370"
            width="54"
            height="17"
            rx="8.5"
            fill="#f472b6"
            fillOpacity=".18"
            stroke="#f472b6"
            strokeOpacity=".6"
          />
          <text
            x="600"
            y="382"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            fill="#f472b6"
            fontFamily="Inter,sans-serif"
          >
            Python
          </text>
          <g className="tb-glow">
            <circle cx="600" cy="232" r="46" fill="#0a2a55" stroke="#38bdf8" strokeWidth="2" />
            <circle cx="600" cy="232" r="56" fill="none" stroke="#38bdf8" strokeOpacity=".4">
              <animate attributeName="r" values="52;66;52" dur="3s" repeatCount="indefinite" />
              <animate attributeName="stroke-opacity" values=".5;0;.5" dur="3s" repeatCount="indefinite" />
            </circle>
          </g>
          <text
            x="600"
            y="228"
            textAnchor="middle"
            fontSize="22"
            fontWeight="800"
            fill="#fff"
            fontFamily="Plus Jakarta Sans,Inter,sans-serif"
          >
            96%
          </text>
          <text
            x="600"
            y="246"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="700"
            fill="#7dd3fc"
            fontFamily="Inter,sans-serif"
          >
            AI MATCH
          </text>
          <text
            x="600"
            y="408"
            textAnchor="middle"
            fontSize="12"
            fontWeight="700"
            fill="#7dd3fc"
            fontFamily="Inter,sans-serif"
            letterSpacing="1.5"
          >
            MATCH TALENT
          </text>
          <g className="tb-float" style={{ animationDelay: '-2s' } as React.CSSProperties}>
            <rect
              x="796"
              y="52"
              width="368"
              height="300"
              rx="16"
              fill="#071428"
              stroke="#38bdf8"
              strokeOpacity=".35"
            />
            <rect x="796" y="52" width="368" height="40" rx="16" fill="#0d213f" />
            <rect x="796" y="76" width="368" height="16" fill="#0d213f" />
            <text
              x="814"
              y="78"
              fontSize="12.5"
              fontWeight="800"
              fill="#fff"
              fontFamily="Plus Jakarta Sans,Inter,sans-serif"
            >
              Cloud ATS · Hiring Pipeline
            </text>
            <circle cx="1140" cy="72" r="5" fill="#34d399">
              <animate attributeName="opacity" values="1;.2;1" dur="1.6s" repeatCount="indefinite" />
            </circle>
            <text
              x="812"
              y="118"
              fontSize="10.5"
              fontWeight="700"
              fill="#38bdf8"
              fontFamily="Inter,sans-serif"
            >
              Applied
            </text>
            <rect x="812" y="126" width="78" height="3" rx="1.5" fill="#38bdf8" />
            <rect
              x="812"
              y="140"
              width="78"
              height="54"
              rx="8"
              fill="#0f2547"
              stroke="#38bdf8"
              strokeOpacity=".5"
            />
            <circle cx="826" cy="156" r="7" fill="#38bdf8" fillOpacity=".9" />
            <rect x="838" y="151" width="38" height="5" rx="2.5" fill="#cbd5e1" fillOpacity=".8" />
            <rect x="838" y="161" width="26" height="4" rx="2" fill="#64748b" />
            <rect x="820" y="176" width="62" height="5" rx="2.5" fill="#38bdf8" fillOpacity=".3" />
            <rect
              x="812"
              y="204"
              width="78"
              height="54"
              rx="8"
              fill="#0f2547"
              stroke="#38bdf8"
              strokeOpacity=".5"
            />
            <circle cx="826" cy="220" r="7" fill="#38bdf8" fillOpacity=".9" />
            <rect x="838" y="215" width="38" height="5" rx="2.5" fill="#cbd5e1" fillOpacity=".8" />
            <rect x="838" y="225" width="26" height="4" rx="2" fill="#64748b" />
            <rect x="820" y="240" width="62" height="5" rx="2.5" fill="#38bdf8" fillOpacity=".3" />
            <text
              x="898"
              y="118"
              fontSize="10.5"
              fontWeight="700"
              fill="#a78bfa"
              fontFamily="Inter,sans-serif"
            >
              Interview
            </text>
            <rect x="898" y="126" width="78" height="3" rx="1.5" fill="#a78bfa" />
            <rect
              x="898"
              y="140"
              width="78"
              height="54"
              rx="8"
              fill="#0f2547"
              stroke="#a78bfa"
              strokeOpacity=".5"
            />
            <circle cx="912" cy="156" r="7" fill="#a78bfa" fillOpacity=".9" />
            <rect x="924" y="151" width="38" height="5" rx="2.5" fill="#cbd5e1" fillOpacity=".8" />
            <rect x="924" y="161" width="26" height="4" rx="2" fill="#64748b" />
            <rect x="906" y="176" width="62" height="5" rx="2.5" fill="#a78bfa" fillOpacity=".3" />
            <rect
              x="898"
              y="204"
              width="78"
              height="54"
              rx="8"
              fill="#0f2547"
              stroke="#a78bfa"
              strokeOpacity=".5"
            />
            <circle cx="912" cy="220" r="7" fill="#a78bfa" fillOpacity=".9" />
            <rect x="924" y="215" width="38" height="5" rx="2.5" fill="#cbd5e1" fillOpacity=".8" />
            <rect x="924" y="225" width="26" height="4" rx="2" fill="#64748b" />
            <rect x="906" y="240" width="62" height="5" rx="2.5" fill="#a78bfa" fillOpacity=".3" />
            <text
              x="984"
              y="118"
              fontSize="10.5"
              fontWeight="700"
              fill="#fbbf24"
              fontFamily="Inter,sans-serif"
            >
              Offer
            </text>
            <rect x="984" y="126" width="78" height="3" rx="1.5" fill="#fbbf24" />
            <rect
              x="984"
              y="140"
              width="78"
              height="54"
              rx="8"
              fill="#0f2547"
              stroke="#fbbf24"
              strokeOpacity=".5"
            />
            <circle cx="998" cy="156" r="7" fill="#fbbf24" fillOpacity=".9" />
            <rect x="1010" y="151" width="38" height="5" rx="2.5" fill="#cbd5e1" fillOpacity=".8" />
            <rect x="1010" y="161" width="26" height="4" rx="2" fill="#64748b" />
            <rect x="992" y="176" width="62" height="5" rx="2.5" fill="#fbbf24" fillOpacity=".3" />
            <text
              x="1070"
              y="118"
              fontSize="10.5"
              fontWeight="700"
              fill="#34d399"
              fontFamily="Inter,sans-serif"
            >
              Hired
            </text>
            <rect x="1070" y="126" width="78" height="3" rx="1.5" fill="#34d399" />
            <rect
              x="1070"
              y="140"
              width="78"
              height="54"
              rx="8"
              fill="#0f2547"
              stroke="#34d399"
              strokeOpacity=".5"
            />
            <circle cx="1084" cy="156" r="7" fill="#34d399" fillOpacity=".9" />
            <rect x="1096" y="151" width="38" height="5" rx="2.5" fill="#cbd5e1" fillOpacity=".8" />
            <rect x="1096" y="161" width="26" height="4" rx="2" fill="#64748b" />
            <rect x="1078" y="176" width="62" height="5" rx="2.5" fill="#34d399" fillOpacity=".3" />
            <path
              d="M1126 154l4 4 8-9"
              stroke="#34d399"
              strokeWidth="2.4"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
          <text
            x="980"
            y="392"
            textAnchor="middle"
            fontSize="12"
            fontWeight="700"
            fill="#7dd3fc"
            fontFamily="Inter,sans-serif"
            letterSpacing="1.5"
          >
            HIRE FASTER
          </text>
          <path d="M404 202h44" stroke="#38bdf8" strokeWidth="2" markerEnd="url(#ar)" />
          <path d="M752 202h40" stroke="#38bdf8" strokeWidth="2" />
          <g fill="#38bdf8">
            <path d="M448 202l-9-5v10z" />
            <path d="M792 202l-9-5v10z" />
          </g>
        </svg>
      </div>
    </section>
  );
}
