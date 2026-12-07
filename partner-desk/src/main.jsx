// Partner Desk: read-only matter register prototype. Fictional data only.
// State lives in React memory. No network calls, no browser storage.
(function () {
  const root = document.getElementById('root');
  if (!window.React || !window.ReactDOM) {
    root.textContent = 'Partner Desk could not start because its bundled React files did not load.';
    return;
  }
  const { useState, useMemo, useRef, useEffect, useLayoutEffect } = React;

  // Exact fictional register, as supplied. Adjacent separators mean a missing value.
  const RAW = `firmNo|sourceId|caption|court|county|senior|associate|indexNo|commenced|rji|noteOfIssue|lossDate|history
0001-DEMO|S-01|Alder Works / loading bay|Supreme Court|Westchester|Counsel A|Associate Elm|IDX-DEMO-01|2026-02-04|2026-04-15||2025-11-18|The sample file records a loading-bay inspection and an exchange of photographs.
0002-DEMO|S-02|Birch Arcade / storefront|City Court|Westchester|Counsel B|Associate Fern|IDX-DEMO-02|2026-03-09||||The simulated file contains the storefront lease and an initial correspondence log.
0003-DEMO||Cedar Quay / easement|Supreme Court|Rockland|Counsel A||IDX-DEMO-03|2026-04-11|2026-06-05|||The fictional record includes two survey plans. The associate field was left blank.
0004-DEMO|S-04|Delta Loom / sample shipment|U.S. District Court|Orange|Counsel C|Associate Gale|IDX-DEMO-04|2025-10-14|||2025-06-02|A fictional shipment receipt and a sample inspection report appear in the file.
0005-DEMO|S-05|Elm Hall / entryway|Supreme Court|Westchester||Associate Elm|IDX-DEMO-05|2026-05-07|||2026-01-19|A mock incident diagram was added to the file. No senior attorney is listed.
0006-DEMO|S-06|Finch Yard / access lane|Supreme Court|Putnam|Counsel B|Associate Fern|IDX-DEMO-06|2025-07-23|2025-10-20|2026-07-14||A survey and two recorded procedural dates are present in this training scenario.
0007-DEMO|S-06|Grove Lane / service agreement|Supreme Court|Rockland|Counsel A|Associate Gale|IDX-DEMO-07|2026-01-16|2026-03-12|||The mock service file contains a signed agreement. Its source ID intentionally repeats another file’s.
0008-DEMO|S-08|Harbor Glass / delivery|City Court|Orange|Counsel C||IDX-DEMO-08|2026-06-26|||2026-02-27|The sample record describes a delivery discrepancy; it does not name an associate.
0009-DEMO|S-09|Indigo Mill / retaining wall|Supreme Court|Putnam|Counsel A|Associate Elm|IDX-DEMO-09|2025-12-03|2026-03-25||2025-08-12|A fictional engineering note describes the wall. It records no verified deadline.
0010-DEMO|S-10|Juniper Bay / workshop|U.S. District Court|Westchester||Associate Fern|IDX-DEMO-10|2026-07-15||||The sample workshop file has a venue entry but no senior-attorney entry.
0011-DEMO||Kite Row / walkway|Supreme Court|Orange|Counsel B|Associate Gale|IDX-DEMO-11|2026-03-18|2026-07-09||2025-12-01|The training file records commencement and an RJI date; the source ID is blank.
0012-DEMO|S-12|Larch Field / gate repair|Supreme Court|Rockland|Counsel C||IDX-DEMO-12|2025-11-04|2026-02-09|2026-09-10|2025-07-17|In the fictional history, a repair invoice and site sketch were received.`;

  function parseRegister(raw) {
    const lines = raw.trim().split('\n');
    const head = lines[0].split('|');
    return lines.slice(1).map((line) => {
      const cells = line.split('|');
      const rec = {};
      head.forEach((key, i) => { rec[key] = String(cells[i] == null ? '' : cells[i]).trim(); });
      return rec;
    });
  }

  const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const RECORDS = parseRegister(RAW).sort((a, b) => byText(a.firmNo, b.firmNo));
  const TOTAL = RECORDS.length;
  const BY_ID = new Map(RECORDS.map((r) => [r.firmNo, r]));
  const NONE = '__not_listed__';
  const EMPTY = { matter: '', senior: '', associate: '', court: '', county: '' };
  const distinct = (key) => [...new Set(RECORDS.map((r) => r[key]).filter(Boolean))].sort(byText);
  const OPTIONS = { senior: distinct('senior'), associate: distinct('associate'), court: distinct('court'), county: distinct('county') };
  const countyTotal = (c) => RECORDS.filter((r) => r.county === c).length;
  const COUNTY_ORDER = OPTIONS.county.slice().sort((a, b) => countyTotal(b) - countyTotal(a) || byText(a, b));
  const BAR_MAX = Math.max(1, ...COUNTY_ORDER.map(countyTotal));
  const SOURCE_USES = RECORDS.reduce((m, r) => {
    if (r.sourceId) (m[r.sourceId] = m[r.sourceId] || []).push(r.firmNo);
    return m;
  }, {});

  const FILTER_META = [
    { key: 'matter', label: 'Firm matter number' },
    { key: 'senior', label: 'Senior attorney', role: true },
    { key: 'associate', label: 'Associate', role: true },
    { key: 'court', label: 'Court' },
    { key: 'county', label: 'County' },
  ];

  function matches(r, f, skip) {
    for (const { key, role } of FILTER_META) {
      if (key === skip || !f[key]) continue;
      const field = key === 'matter' ? r.firmNo : r[key];
      if (role && f[key] === NONE) { if (field) return false; }
      else if (field !== f[key]) return false;
    }
    return true;
  }
  const shown = (v) => (v === NONE ? 'Not listed' : v);

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // String-based so no time zone can shift the calendar day.
  function fmtDate(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) return s || '';
    return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`;
  }

  const Blank = ({ role }) => <span className="blank">{role ? 'Not listed' : 'Not supplied'}</span>;
  const val = (v, role) => (v ? v : <Blank role={role} />);

  const Icon = ({ d, size = 16 }) => (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
  const Chevron = () => <Icon d="M6 3.5 10.5 8 6 12.5" />;
  const ChevronDown = () => <Icon d="M3.5 6 8 10.5 12.5 6" />;
  const Check = () => <Icon d="M3 8.5 6.5 12 13 4.5" />;
  const XIcon = () => <Icon d="M4 4l8 8M12 4l-8 8" />;
  const BackIcon = () => <Icon d="M13 8H3.5M7.5 3.5 3 8l4.5 4.5" />;

  function PageHead({ eyebrow, title }) {
    return (
      <header className="head">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h1 id="page-title" tabIndex={-1}>{title}</h1>
        </div>
        <p className="badge"><span className="dot" aria-hidden="true"></span>Prototype · Fictional data</p>
      </header>
    );
  }

  function Stat({ label, value, note }) {
    return (
      <div className="stat">
        <p className="sl">{label}</p>
        <p className="sv">{value}</p>
        <p className="sn">{note}</p>
      </div>
    );
  }

  function FilterSelect({ id, label, value, options, notListed, onChange }) {
    return (
      <div className={'field' + (value ? ' set' : '')}>
        <label htmlFor={id}>{label}</label>
        <div className="sel">
          <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">All</option>
            {options.map((o) => <option key={o} value={o}>{o}</option>)}
            {notListed && <option value={NONE}>Not listed</option>}
          </select>
        </div>
      </div>
    );
  }

  function MatterCombo({ value, onChange }) {
    const [text, setText] = useState(value);
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(-1);
    const inputRef = useRef(null);
    useEffect(() => { setText(value); }, [value]);
    const q = text === value ? '' : text.trim().toLowerCase();
    const opts = RECORDS.filter((r) => r.firmNo.toLowerCase().includes(q));
    useEffect(() => {
      if (open && active >= 0) {
        const el = document.getElementById('mo-' + active);
        if (el) el.scrollIntoView({ block: 'nearest' });
      }
    }, [active, open]);

    const choose = (r) => { onChange(r.firmNo); setText(r.firmNo); setOpen(false); setActive(-1); };
    const onInput = (e) => {
      const t = e.target.value;
      setText(t);
      setOpen(true);
      setActive(t.trim() ? 0 : -1);
      if (!t.trim() && value) onChange('');
    };
    const onKey = (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!open) { setOpen(true); setActive(Math.max(0, opts.findIndex((r) => r.firmNo === value))); }
        else setActive((a) => Math.min(a + 1, opts.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (open) setActive((a) => Math.max(a - 1, 0));
      } else if (e.key === 'Enter') {
        if (open && opts[active]) { e.preventDefault(); choose(opts[active]); }
      } else if (e.key === 'Escape') {
        if (open) { e.preventDefault(); setOpen(false); setActive(-1); setText(value); }
      }
    };
    const close = () => { setOpen(false); setActive(-1); setText(value); };

    return (
      <div className={'field cb' + (value ? ' set' : '')}>
        <label htmlFor="f-matter" id="f-matter-l">Firm matter number</label>
        <div className="cb-in">
          <input
            id="f-matter" ref={inputRef} type="text" role="combobox" autoComplete="off" spellCheck={false}
            aria-autocomplete="list" aria-expanded={open} aria-controls="matter-options"
            aria-activedescendant={open && opts[active] ? 'mo-' + active : undefined}
            placeholder="All · type to search" value={text}
            onChange={onInput} onKeyDown={onKey} onBlur={close} onClick={() => setOpen(true)}
          />
          {value && (
            <button type="button" className="ib" aria-label="Clear firm matter number"
              onClick={() => { onChange(''); setText(''); if (inputRef.current) inputRef.current.focus(); }}>
              <XIcon />
            </button>
          )}
          <button type="button" className="ib" tabIndex={-1} aria-label="Show matter numbers"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => { setOpen((o) => !o); if (inputRef.current) inputRef.current.focus(); }}>
            <ChevronDown />
          </button>
        </div>
        {open && (opts.length ? (
          <ul id="matter-options" role="listbox" aria-labelledby="f-matter-l" className="lb">
            {opts.map((r, i) => (
              <li key={r.firmNo} id={'mo-' + i} role="option" aria-selected={i === active}
                className={(i === active ? 'act' : '') + (r.firmNo === value ? ' cur' : '')}
                onMouseDown={(e) => e.preventDefault()} onClick={() => choose(r)}
                onMouseMove={() => { if (active !== i) setActive(i); }}>
                <span className="on">{r.firmNo}</span>
                <span className="oc">{r.caption}</span>
                {r.firmNo === value && <Check />}
              </li>
            ))}
          </ul>
        ) : (
          <p id="matter-options" className="lb lb-none" role="status">No matching matter numbers</p>
        ))}
      </div>
    );
  }

  function Register({ rows, onOpen, onClear }) {
    return (
      <section className="panel reg-panel" aria-labelledby="reg-h">
        <div className="phead">
          <h2 id="reg-h" className="ph" tabIndex={-1}>Matter register</h2>
          <p className="count" aria-live="polite" aria-atomic="true">
            <b>{rows.length}</b> of {TOTAL} matters · sorted by firm matter number
          </p>
        </div>
        {rows.length ? (
          <div className="tscroll">
          <table className="reg">
            <caption className="sr-only">Matter register, sorted by firm matter number. Select a matter number to open its file.</caption>
            <thead>
              <tr>
                {['Firm matter number', 'Caption', 'Senior attorney', 'Associate', 'Court', 'County'].map((c) => <th scope="col" key={c}>{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.firmNo}>
                  <th scope="row" className="no">
                    <button type="button" className="mlink" data-open={r.firmNo} onClick={() => onOpen(r.firmNo)}>
                      <span className="sr-only">Open matter </span>
                      <span className="num">{r.firmNo}</span>
                      <span className="go" aria-hidden="true"><span className="cta">Open file</span><Chevron /></span>
                    </button>
                  </th>
                  <td className="cap" data-l="Caption">{val(r.caption)}</td>
                  <td data-l="Senior attorney">{val(r.senior, true)}</td>
                  <td data-l="Associate">{val(r.associate, true)}</td>
                  <td data-l="Court">{val(r.court)}</td>
                  <td data-l="County">{val(r.county)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        ) : (
          <div className="empty">
            <p className="empty-t">No matters match these filters</p>
            <button type="button" className="btn" onClick={onClear}>Clear filters</button>
          </div>
        )}
      </section>
    );
  }

  function CountyChart({ rows, selected, onToggle }) {
    const counts = {};
    COUNTY_ORDER.forEach((c) => { counts[c] = rows.filter((r) => r.county === c).length; });
    return (
      <section className="panel chart" aria-labelledby="c-h">
        <h2 id="c-h" className="ph">Matters by county</h2>
        <p className="hint">Counts apply every filter except County. Select a bar to filter; select it again to clear County.</p>
        <ul className="bars">
          {COUNTY_ORDER.map((c) => {
            const n = counts[c];
            const on = selected === c;
            const word = n === 1 ? 'matter' : 'matters';
            return (
              <li key={c}>
                <button type="button" className={'bar' + (on ? ' on' : '') + (selected && !on ? ' dim' : '')}
                  aria-pressed={on} data-county={c} onClick={() => onToggle(c)}
                  title={`${c}: ${n} ${word}${on ? ' (selected)' : ''}`}>
                  <span className="bl">{on && <Check />}<span>{c}</span></span>
                  <span className="track" aria-hidden="true"><span className="fill" style={{ width: (n / BAR_MAX) * 100 + '%' }}></span></span>
                  <span className="bn">{n}<span className="sr-only"> {word}</span></span>
                </button>
              </li>
            );
          })}
        </ul>
        {selected && <p className="selnote">Selected county: <b>{selected}</b></p>}
      </section>
    );
  }

  function Portfolio({ filters, setFilter, toggleCounty, clearAll, rows, onOpen }) {
    const counties = new Set(rows.map((r) => r.county).filter(Boolean)).size;
    const seniorBlank = rows.filter((r) => !r.senior).length;
    const assocBlank = rows.filter((r) => !r.associate).length;
    const chartRows = useMemo(() => RECORDS.filter((r) => matches(r, filters, 'county')), [filters]);
    const active = FILTER_META.filter((m) => filters[m.key]);
    const clearFromEmpty = () => {
      clearAll();
      requestAnimationFrame(() => { const h = document.getElementById('reg-h'); if (h) h.focus(); });
    };
    return (
      <main>
        <PageHead eyebrow="PARTNER DESK / 01 PORTFOLIO" title="Matters I supervise" />
        <section className="cards" aria-label="Summary of matters in view">
          <Stat label="Matters in view" value={rows.length} note={`of ${TOTAL} in the register`} />
          <Stat label="Counties in view" value={counties} note="distinct, non-blank" />
          <Stat label="Senior not listed" value={seniorBlank} note="senior attorney blank" />
          <Stat label="Associate not listed" value={assocBlank} note="associate blank" />
        </section>

        <section className="panel filters" aria-labelledby="f-h">
          <h2 id="f-h" className="ph">Filters</h2>
          <div className="fgrid">
            <MatterCombo value={filters.matter} onChange={(v) => setFilter('matter', v)} />
            <FilterSelect id="f-senior" label="Senior attorney" value={filters.senior} options={OPTIONS.senior} notListed onChange={(v) => setFilter('senior', v)} />
            <FilterSelect id="f-associate" label="Associate" value={filters.associate} options={OPTIONS.associate} notListed onChange={(v) => setFilter('associate', v)} />
            <FilterSelect id="f-court" label="Court" value={filters.court} options={OPTIONS.court} onChange={(v) => setFilter('court', v)} />
            <FilterSelect id="f-county" label="County" value={filters.county} options={OPTIONS.county} onChange={(v) => setFilter('county', v)} />
          </div>
          <div className="activebar">
            <div className="activelist" id="active-filters">
              <span className="al">Active filters:</span>
              {active.length
                ? active.map((m) => <span key={m.key} className="chip">{m.label}: <b>{shown(filters[m.key])}</b></span>)
                : <span className="none">None. All {TOTAL} matters shown.</span>}
            </div>
            <button type="button" className="btn ghost" onClick={clearAll}>Clear filters</button>
          </div>
        </section>

        <div className="split">
          <Register rows={rows} onOpen={onOpen} onClear={clearFromEmpty} />
          <aside className="side" aria-label="County chart and register notes">
            <CountyChart rows={chartRows} selected={filters.county} onToggle={toggleCounty} />
            <section className="panel note" aria-labelledby="n-h">
              <h2 id="n-h" className="ph">What the register tells you</h2>
              <p>Staffing blanks mean not listed, not unassigned. Next action and verified deadline are not supplied. The official docket controls.</p>
            </section>
          </aside>
        </div>
      </main>
    );
  }

  function Group({ area, title, note, items }) {
    const id = 'g-' + area;
    return (
      <section className={'panel group g-' + area} aria-labelledby={id}>
        <h3 id={id} className="gh">{title}</h3>
        {note && <p className="gnote">{note}</p>}
        <dl className="kv">
          {items.map(([k, v, role, sub]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v ? v : <Blank role={role} />}{sub && <span className="sub">{sub}</span>}</dd>
            </div>
          ))}
        </dl>
      </section>
    );
  }

  function MatterFile({ rec }) {
    const shared = rec.sourceId ? SOURCE_USES[rec.sourceId].filter((id) => id !== rec.firmNo) : [];
    return (
      <article className="mfile" aria-labelledby="mf-cap">
        <div className="panel mhead" aria-live="polite">
          <p className="mno">{rec.firmNo}</p>
          <h2 id="mf-cap" className="mcap">{rec.caption || 'Caption not supplied'}</h2>
        </div>
        <div className="mgrid">
          <Group area="venue" title="File and venue" items={[
            ['Firm matter number', rec.firmNo],
            ['Source Matter ID', rec.sourceId, false, shared.length ? `Also recorded on ${shared.join(', ')}. A source ID is not a unique key.` : ''],
            ['Index number', rec.indexNo],
            ['Court', rec.court],
            ['County', rec.county],
          ]} />
          <Group area="team" title="Handling team" items={[
            ['Senior attorney', rec.senior, true],
            ['Associate', rec.associate, true],
          ]} />
          <Group area="dates" title="Source dates / not deadlines" note="Dates as recorded in the source. None of them is a deadline." items={[
            ['Commenced', fmtDate(rec.commenced)],
            ['RJI (Request for Judicial Intervention)', fmtDate(rec.rji)],
            ['Note of issue', fmtDate(rec.noteOfIssue)],
            ['Loss date', fmtDate(rec.lossDate)],
          ]} />
          <section className="panel group g-hist" aria-labelledby="g-hist">
            <h3 id="g-hist" className="gh">Recorded history</h3>
            <p className="gnote">The narrative exactly as supplied in the register. Not a summary.</p>
            <blockquote className="narr">{val(rec.history)}</blockquote>
          </section>
          <section className="panel group g-docket" aria-labelledby="g-docket">
            <h3 id="g-docket" className="gh">Docket check</h3>
            <p className="dline"><span className="dk">Next action:</span> <span className="blank">Not supplied</span></p>
            <p className="dline"><span className="dk">Next verified deadline:</span> <span className="blank">Not supplied</span></p>
            <p className="gnote">The official docket controls.</p>
          </section>
        </div>
      </article>
    );
  }

  function Detail({ selected, setSelected, rows, filters, onBack }) {
    const rec = selected ? BY_ID.get(selected) : null;
    const active = FILTER_META.filter((m) => filters[m.key]);
    const kept = active.length ? '; ' + active.map((m) => `${m.label}: ${shown(filters[m.key])}`).join('; ') : '; no filters';
    return (
      <main>
        <PageHead eyebrow="PARTNER DESK / 02 MATTER FILE" title="Matter detail" />
        <section className="panel dbar" aria-label="Matter file controls">
          <div className="dback">
            <button type="button" className="btn ghost" id="back-btn" onClick={onBack}><BackIcon />Back to matter register</button>
            <p className="kept" id="kept">Register view kept: {rows.length} of {TOTAL} matters{kept}.</p>
          </div>
          <div className="field dsel">
            <label htmlFor="d-sel">Matter number</label>
            <div className="sel">
              <select id="d-sel" value={selected} onChange={(e) => setSelected(e.target.value)}>
                <option value="">Select one matter number</option>
                {RECORDS.map((r) => <option key={r.firmNo} value={r.firmNo}>{r.firmNo} · {r.caption}</option>)}
              </select>
            </div>
          </div>
        </section>
        {rec ? <MatterFile rec={rec} /> : (
          <section className="panel pick" aria-live="polite">
            <p className="pick-t">Select one matter number.</p>
            <p className="pick-s">Use the selector above, or open a number from the matter register.</p>
          </section>
        )}
      </main>
    );
  }

  function App() {
    const [page, setPage] = useState('register');
    const [filters, setFilters] = useState(EMPTY);
    const [selected, setSelected] = useState('');
    const nav = useRef({ focus: null, scroll: 0, opened: '' });
    const rows = useMemo(() => RECORDS.filter((r) => matches(r, filters)), [filters]);

    const setFilter = (key, v) => setFilters((f) => ({ ...f, [key]: v }));
    const toggleCounty = (c) => setFilters((f) => ({ ...f, county: f.county === c ? '' : c }));
    const clearAll = () => setFilters(EMPTY);
    const openMatter = (id) => {
      nav.current = { focus: 'detail', scroll: window.scrollY, opened: id };
      setSelected(id);
      setPage('detail');
    };
    const showDetail = () => {
      nav.current = { focus: 'detail', scroll: window.scrollY, opened: '' };
      setPage('detail');
    };
    const showRegister = () => { nav.current.focus = 'register'; setPage('register'); };

    useLayoutEffect(() => {
      const n = nav.current;
      if (!n.focus) return;
      if (n.focus === 'detail') {
        window.scrollTo(0, 0);
        const h = document.getElementById('page-title');
        if (h) h.focus();
      } else {
        window.scrollTo(0, n.scroll);
        const btn = n.opened ? document.querySelector('[data-open="' + n.opened + '"]') : null;
        const target = btn || document.getElementById('page-title');
        if (target) target.focus();
      }
      n.focus = null;
    }, [page]);

    return (
      <div className="wrap">
        <nav className="topnav" aria-label="Partner Desk pages">
          <div className="tabs">
            <button type="button" className="tab" aria-current={page === 'register' ? 'page' : undefined}
              onClick={() => { if (page !== 'register') showRegister(); }}>Matter register</button>
            <button type="button" className="tab" aria-current={page === 'detail' ? 'page' : undefined}
              onClick={() => { if (page !== 'detail') showDetail(); }}>Matter detail</button>
          </div>
          <p className="ro">Read-only. Excel remains the editable register.</p>
        </nav>
        {page === 'register'
          ? <Portfolio filters={filters} setFilter={setFilter} toggleCounty={toggleCounty} clearAll={clearAll} rows={rows} onOpen={openMatter} />
          : <Detail selected={selected} setSelected={setSelected} rows={rows} filters={filters} onBack={showRegister} />}
      </div>
    );
  }

  ReactDOM.createRoot(root).render(<App />);
})();
