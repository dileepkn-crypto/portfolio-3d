// ─────────────────────────────────────────────────────────────────────────────
//  ALL PORTFOLIO CONTENT LIVES HERE.  Edit text, links and order — the 3D world
//  rebuilds itself from this file. Re-order the PROJECTS array to re-order doors.
//
//  Each project has a `scene` key that picks its 3D hero object:
//    triton | adventureworks | rail | waste | drowsy | fakesite | certichain | rag | agrimart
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
    { v: '0', l: 'Projects in this corridor' },   // filled from PROJECTS.length below
    { v: '2027', l: 'Graduating batch' },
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
    id: 'adventureworks',
    scene: 'adventureworks',
    accent: '#f2c811',   // Power BI yellow
    door: 'GLOBAL SALES COMMAND CENTER',
    kicker: 'Power BI · Business intelligence',
    title: 'Global Sales Command Center',
    subtitle: 'Adventure Works · Power BI executive dashboard',
    points: [
      'An interactive Power BI dashboard built on the AdventureWorks dataset.',
      'Brings performance across products, regions and time into one decision-ready command center.',
    ],
    chips: ['Power BI', 'Data analysis'],
    image: null,   // e.g. 'assets/projects/adventureworks.jpg' — add your Power BI screenshot, then set this path
    links: [],
  },
  {
    id: 'rail',
    scene: 'rail',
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
    id: 'waste',
    scene: 'waste',
    accent: '#5be584',
    door: 'SMART WASTE PLATFORM',
    kicker: 'Smart city · Data analysis',
    title: 'Mysore Smart Waste Intelligence Platform',
    subtitle: 'Swachh Mysuru · AI-powered smart-city monitoring',
    points: [
      'AI waste monitoring: YOLO detects waste in images and records its type, severity and confidence.',
      'A municipality dashboard shows ward-wise records so planners can act on them.',
    ],
    chips: ['YOLO', 'Flask', 'SQLite', 'Smart city'],
    links: [],
  },
  {
    id: 'drowsy',
    scene: 'drowsy',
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
    id: 'fakesite',
    scene: 'fakesite',
    accent: '#a78bfa',
    door: 'FAKE WEBSITE DETECTION',
    kicker: 'Machine learning · Streamlit',
    title: 'Fake Website Detection',
    subtitle: 'Two-stage machine-learning detector',
    points: [
      'A Linear SVM on TF-IDF character n-grams makes the prediction, and Gradient Boosting handles the classification.',
      'Runs as an interactive Streamlit app.',
    ],
    chips: ['Python', 'Linear SVM', 'Gradient Boosting', 'TF-IDF', 'Streamlit'],
    links: [],
  },
  {
    id: 'certichain',
    scene: 'certichain',
    accent: '#2de2b0',
    door: 'CERTICHAIN',
    kicker: 'Flask · Cryptography',
    title: 'CertiChain',
    subtitle: 'Certificate verification with cryptographic signatures',
    points: [
      'Certificate verification built with Flask.',
      'SHA-256 hashing and RSA-PSS signatures prove a certificate is genuine and unaltered.',
    ],
    chips: ['Flask', 'SHA-256', 'RSA-PSS', 'Cryptography'],
    links: [],
  },
  {
    id: 'rag',
    scene: 'rag',
    accent: '#6c8cff',
    door: 'KNOWLEDGE INTELLIGENCE',
    kicker: 'Enterprise RAG · LLM',
    title: 'Academic Knowledge Intelligence Platform',
    subtitle: 'Retrieval-augmented generation for academic and research documents',
    points: [
      'Ingestion pipeline for PDF, DOCX and TXT files, with embeddings stored in Chroma and metadata in MySQL.',
      'Top-K search, reranking and context building let an LLM give citation-backed answers.',
    ],
    chips: ['RAG', 'Embeddings', 'Chroma', 'MySQL', 'LLM'],
    links: [],
  },
  {
    id: 'agrimart',
    scene: 'agrimart',
    accent: '#a6e22e',
    door: 'AGRIMART',
    kicker: 'Full-stack · PHP · MySQL',
    title: 'AgriMart',
    subtitle: 'Online agricultural marketplace',
    points: [
      'A database-driven marketplace on the XAMPP stack: user login, product listing and browsing, and cart checkout.',
      'An admin panel for managing sellers and orders.',
    ],
    chips: ['PHP', 'MySQL', 'Apache', 'XAMPP'],
    links: [],
  },
];

PROFILE.stats[1].v = String(PROJECTS.length);

export const CREDENTIALS = {
  experience: {
    role: 'AI & ML Intern',
    org: 'Triton Valves Ltd, Mysuru',
    when: 'Apr 2026 – Oct 2026',
    note: 'TRITON IDSS · data cleaning, feature engineering, Scikit-learn models, Flask API, React dashboard',
  },
  education: [
    { what: 'B.E. Computer Science (AI & ML)', where: 'Maharaja Institute of Technology Thandavapura', when: '2023 – 2027', },
    { what: 'PUC', where: 'Mandavya Excellence PU College', when: '2021 – 2023', score: '86%' },
  ],
  certs: [
    { title: 'Google Cloud Engineering', issuer: 'Google' },
    { title: 'Project Management Certificate', issuer: 'Google' },
    { title: 'Artificial Intelligence Fundamentals', issuer: 'IBM' },
    { title: 'Customer Engagement', issuer: 'IBM' },
    { title: 'Entrepreneurial Thinking', issuer: 'IUCEE · Global Expert Program' },
    { title: 'Fundamental Generative AI Concepts and Applications', issuer: 'Micro Degree' },
    { title: 'Fundamental MLOps Concepts and Practices', issuer: 'Micro Degree' },
  ],
};

/** The ordered list of stops the camera visits. Built from the data above. */
export function buildStops() {
  const stops = [];
  stops.push({
    type: 'prologue', scene: 'neural', accent: '#f4b860', nav: 'Prologue', door: null,
  });
  PROJECTS.forEach((p, i) =>
    stops.push({ ...p, type: 'project', nav: p.door.length > 16 ? p.title.split(' ').slice(0, 2).join(' ') : p.door, projectIndex: i }),
  );
  stops.push({
    type: 'credentials', scene: 'plaques', accent: '#d9b46a', nav: 'Credentials',
    door: 'CREDENTIALS', kicker: 'Experience · Credentials', title: 'The Vault',
  });
  stops.push({
    type: 'contact', scene: 'portrait', accent: '#ffb454', nav: 'Contact',
    door: 'THE FINAL DOOR', kicker: 'Chapter · Contact', title: 'Let’s build something.',
  });
  stops.forEach((s, i) => { s.index = i; });
  return stops;
}
