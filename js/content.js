// ─────────────────────────────────────────────────────────────────────────────
//  ALL PORTFOLIO CONTENT LIVES HERE.  Edit text, links and order — the 3D world
//  rebuilds itself from this file. Re-order the PROJECTS array to re-order doors.
//
//  Each project has a `scene` key that picks its 3D hero object:
//    triton | rag | waste | fakesite | drowsy | adventureworks | rail | certichain | agrimart
//
//  OPTIONAL: drop a real screenshot at the `image` path (e.g. a Power BI export)
//  and it replaces the generated dashboard on the in-world screen automatically.
// ─────────────────────────────────────────────────────────────────────────────

export const PROFILE = {
  name: 'Dileep K N',
  initials: 'DK',
  title: 'AI & ML Engineer',
  tagline: 'AI & ML Engineer · Data Science & Analytics · Software Engineering',
  location: 'Maddur, Karnataka, India',
  email: 'dileepkumar37952@gmail.com',
  phone: '+91 9742665333',
  linkedin: 'https://www.linkedin.com/in/dileep-kn-bb7bb1315',
  github: 'https://github.com/dileepkn-crypto',
  credly: 'https://www.credly.com/users/dileep-kn',
  resume: 'assets/Dileep_KN_Resume.pdf',
  photo: 'assets/portrait.jpg',
  avatar: 'assets/avatar.jpg',
  // Prologue overview. `lead` is the hook; `about` is the longer line (hidden on small portrait phones to keep the panel compact).
  lead: 'I teach machines to see trouble coming — and turn oceans of raw data into clear, confident decisions.',
  about: 'From factory floors to city streets, I build intelligent systems end to end: the model that predicts, the vision that watches, the interface that makes people act. Final-year engineer, team lead, forever curious.',
  // Shown as chips on the prologue (capabilities, not tool names). Full tool list stays in `skills` below.
  strengths: [
    'Predictive modelling', 'Computer vision', 'Data storytelling', 'Full-stack delivery',
    'IoT & embedded', 'Smart-city analytics', 'Team leadership',
  ],
  openTo: 'Open to Data Engineering, AI / ML and Analytics roles',
  stats: [
    { v: '6 mo', l: 'Industry internship' },
    { v: '9', l: 'Projects in this corridor' },
    { v: '5', l: 'Certifications' },
  ],
  skills: [
    'Python', 'SQL', 'C', 'Scikit-learn', 'Pandas', 'NumPy', 'OpenCV', 'Flask', 'React',
    'Streamlit', 'Power BI', 'Tableau', 'Figma', 'Git', 'Google Cloud',
  ],
};

export const PROJECTS = [
  {
    id: 'triton',
    scene: 'triton',
    nav: 'TRITON IDSS',
    accent: '#ff7a45',
    door: 'TRITON IDSS',
    kicker: 'Flagship · Industry internship',
    title: 'TRITON IDSS',
    subtitle: 'Industrial predictive maintenance & failure intelligence',
    points: [
      'Analysed machine operating and maintenance data at Triton Valves Ltd to surface failure patterns and support Industry 4.0 initiatives.',
      'Built Scikit-learn prediction and recommendation models that flag equipment failure risk and suggest maintenance actions from sensor data.',
      'Shipped a full-stack tool — Flask backend and React dashboard — so maintenance teams can act on model output.',
    ],
    chips: ['Scikit-learn', 'Flask', 'React', 'Pandas', 'Feature engineering'],
    role: 'Team lead · AI & ML Intern · Triton Valves Ltd, Mysuru · Apr–Oct 2026',
    links: [],           // e.g. { label: 'GitHub', href: 'https://github.com/…' }
  },
  {
    id: 'rag',
    scene: 'rag',
    nav: 'Knowledge RAG',
    accent: '#a78bfa',
    door: 'KNOWLEDGE RAG',
    kicker: 'Enterprise RAG · LLM',
    title: 'Academic Knowledge Intelligence Platform',
    subtitle: 'Retrieval-augmented generation for academic and research documents',
    points: [
      'Ingestion pipeline for PDF, DOCX and TXT: text extraction, cleaning, metadata tagging and intelligent chunking.',
      'Embeddings stored in a Chroma vector database, with structured metadata in MySQL.',
      'Top-K search, reranking and context building, so an LLM gives grounded, citation-backed answers.',
    ],
    chips: ['RAG', 'Embeddings', 'Chroma', 'MySQL', 'LLM'],
    links: [],
  },
  {
    id: 'waste',
    scene: 'waste',
    nav: 'Smart Waste',
    accent: '#5be584',
    door: 'SMART WASTE PLATFORM',
    kicker: 'Smart city · Data analysis',
    title: 'Mysore Smart Waste Intelligence Platform',
    subtitle: 'AI-powered smart-city monitoring system',
    points: [
      'AI-driven waste monitoring that applies data analysis to turn collection data into actionable insight for urban planning.',
    ],
    chips: ['Data analysis', 'Python', 'Smart city', 'Insights'],
    role: 'Designed the solution',
    links: [],
  },
  {
    id: 'fakesite',
    scene: 'fakesite',
    nav: 'Fake Sites',
    accent: '#ff5247',
    door: 'FAKE SITE DETECTION',
    kicker: 'Machine learning · Web safety',
    title: 'Fake Website Detection',
    subtitle: 'A two-stage machine learning app',
    points: [
      'A Linear SVM on TF-IDF character n-grams makes the prediction.',
      'Gradient Boosting then handles classification.',
      'Runs as a Streamlit app.',
    ],
    chips: ['Python', 'Linear SVM', 'Gradient Boosting', 'Streamlit'],
    links: [],
  },
  {
    id: 'drowsy',
    scene: 'drowsy',
    nav: 'Drowsiness',
    accent: '#ff5c8a',
    door: 'DROWSINESS DETECTION',
    kicker: 'Computer vision · OpenCV',
    title: 'Employee Drowsiness Detection',
    subtitle: 'Real-time monitoring with Eye Aspect Ratio',
    points: [
      'Real-time drowsiness detection in OpenCV using Eye Aspect Ratio (EAR) analysis of facial landmarks.',
      'Logs timestamped events with Excel summary reports and saved video footage for later review.',
    ],
    chips: ['OpenCV', 'Python', 'EAR analysis', 'Excel reporting'],
    role: 'Computer-vision project',
    links: [],
  },
  {
    id: 'adventureworks',
    scene: 'adventureworks',
    nav: 'Sales BI',
    accent: '#f2c811',   // Power BI yellow
    door: 'GLOBAL SALES COMMAND CENTER',
    kicker: 'Power BI · Business intelligence',
    title: 'Global Sales Command Center',
    subtitle: 'Adventure Works · Power BI executive dashboard',
    // ✏️  EDIT ME — written from a one-line description. Make these match your real report.
    points: [
      'A Power BI command center that pulls Adventure Works global sales into one interactive, decision-ready view.',
      'Drill by territory, product category and time with slicers and cross-filtering to answer “what changed, where?” in seconds.',
      'Designed for decision-makers: KPI cards, trends and regional breakdowns instead of raw tables.',
    ],
    chips: ['Power BI', 'DAX', 'Data modelling', 'Dashboard design'],
    role: 'Designed & built end to end',
    image: null,   // e.g. 'assets/projects/adventureworks.jpg' — add your Power BI screenshot, then set this path
    links: [],
  },
  {
    id: 'rail',
    scene: 'rail',
    nav: 'RailSentinel',
    accent: '#3ee0ff',
    door: 'RAILSENTINEL',
    kicker: 'IoT · Embedded · Robotics',
    title: 'RailSentinel',
    subtitle: 'Autonomous vehicle for rail crack & obstacle detection',
    points: [
      'IoT prototype that rolls along a track: an IR sensor spots cracks while an ultrasonic sensor detects obstacles.',
      'Telegram-bot alerts and a live camera stream over an IP address give operators remote eyes on the line.',
    ],
    chips: ['IoT', 'IR + ultrasonic sensors', 'Telegram Bot', 'Live camera stream'],
    role: 'Hardware + software prototype',
    links: [],
  },
  {
    id: 'certichain',
    scene: 'certichain',
    nav: 'CertiChain',
    accent: '#7aa2ff',
    door: 'CERTICHAIN',
    kicker: 'Security · Cryptography',
    title: 'CertiChain',
    subtitle: 'Certificate verification built with Flask',
    points: [
      'SHA-256 hashing and RSA-PSS signatures check that a certificate is genuine and unaltered.',
    ],
    chips: ['Flask', 'SHA-256', 'RSA-PSS', 'Cryptography'],
    links: [],
  },
  {
    id: 'agrimart',
    scene: 'agrimart',
    nav: 'AgriMart',
    accent: '#a6e34a',
    door: 'AGRIMART',
    kicker: 'Full stack · Database',
    title: 'AgriMart',
    subtitle: 'Online agricultural marketplace',
    points: [
      'A database-driven marketplace built on the XAMPP stack.',
      'User login, product listing and browsing, and cart checkout.',
      'Admin panel for sellers and orders.',
    ],
    chips: ['PHP', 'MySQL', 'Apache', 'XAMPP'],
    links: [],
  },
];

export const CREDENTIALS = {
  experience: {
    role: 'AI & ML Intern',
    org: 'Triton Valves Ltd, Mysuru',
    when: 'Apr 2026 – Oct 2026',
    note: 'TRITON IDSS · data cleaning, feature engineering, Scikit-learn models, Flask API, React dashboard',
  },
  education: [
    { what: 'B.E. Computer Science (AI & ML)', where: 'Maharaja Institute of Technology Thandavapura', when: '2023 – 2027' },
    { what: 'PUC', where: 'Mandavya Excellence PU College', when: '2021 – 2023', score: '86%' },
  ],
  certs: [
    { title: 'Google Cloud Engineering', issuer: 'Google' },
    { title: 'Project Management Certificate', issuer: 'Google' },
    { title: 'Artificial Intelligence Fundamentals', issuer: 'IBM' },
    { title: 'Customer Engagement', issuer: 'IBM' },
    { title: 'Entrepreneurial Thinking', issuer: 'IUCEE · Global Expert Program' },
  ],
};

/** The ordered list of stops the camera visits. Built from the data above. */
export function buildStops() {
  const stops = [];
  stops.push({
    type: 'prologue', scene: 'neural', accent: '#f4b860', nav: 'Prologue', door: null,
  });
  PROJECTS.forEach((p, i) =>
    stops.push({ ...p, type: 'project', nav: p.nav || p.door, projectIndex: i }),
  );
  stops.push({
    type: 'credentials', scene: 'plaques', accent: '#d9b46a', nav: 'Credentials',
    door: 'CREDENTIALS', kicker: 'Experience · Education · Credentials', title: 'The Vault',
  });
  stops.push({
    type: 'contact', scene: 'portrait', accent: '#ffb454', nav: 'Contact',
    door: 'THE FINAL DOOR', kicker: 'Chapter · Contact', title: 'Let’s build something.',
  });
  stops.forEach((s, i) => { s.index = i; });
  return stops;
}
