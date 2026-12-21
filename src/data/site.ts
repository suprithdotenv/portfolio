/**
 * Single source of truth for all site copy.
 * Every factual claim was checked against source code, manifests, READMEs and git history.
 * Do not add metrics, users, awards or roles the repositories don't support.
 *
 * Each project has two layers:
 *   simple: what a visitor outside computer science can read in ten seconds
 *   deep:   the engineering, opened with "Explore the engineering"
 */

export const person = {
  name: 'Suprith Shetty',
  first: 'Suprith',
  last: 'Shetty',
  role: 'Engineering student',
  email: 'shettysuprith04@gmail.com',
  github: 'https://github.com/suprithdotenv',
  githubHandle: 'suprithdotenv',
  college: 'BMS Institute of Technology and Management',
  collegeShort: 'BMSIT&M',
  city: 'Bengaluru',
  coords: '13.1338° N, 77.5684° E', // BMSIT&M campus, Yelahanka
};

export const seo = {
  title: 'Suprith Shetty · Engineering student, BMSIT&M',
  description:
    'Second-year engineering student at BMSIT&M, Bengaluru. Projects in backend engineering, geospatial routing, AI-assisted tools and incident analysis, built solo and with teams.',
};

export type Link = { label: string; href: string };
export type FlowNode = { id: string; label: string; sub: string; detail: string };
export type Pair = { k: string; v: string };
/** solo: I built it. team: built with others (see `team`). contribution: I added to someone else's project. */
export type Role = 'solo' | 'team' | 'contribution';
export type Shot = { file: string; alt: string }; // file name inside src/assets/shots

export type Project = {
  id: 'voyageiq' | 'orbit' | 'mallehaadi' | 'retrieva' | 'nexability' | 'outreach-studio' | 'yapp' | 'astra-chronus' | 'interview-room';
  name: string;
  caption: string; // reference-style chip: ● NAME  /category
  headline: string; // two-tone: line one / line two
  year: string;
  badge?: string;
  chapter: string; // the folder's tab
  when: string; // repository evidence for the dates, never project inception
  proof?: string; // recognition that still needs a source, shown as a warning tag
  role: Role;
  roleLine: string; // one sentence shown at the top of the project: what is mine, what is not
  /** 'map' and 'radar' are drawn from the project's own data; 'diagram' is a schematic built from the code's parameters;
   *  'shots' are real screenshots listed in `shots`. */
  visual: 'map' | 'radar' | 'diagram' | 'shots';
  shots?: Shot[];
  simple: { problem: string; does: string };
  note?: string; // honest caption under the visual
  links: Link[];
  deep: {
    kicker: string;
    motivation: string;
    flowTitle: string;
    flow: FlowNode[];
    workflowTitle: string;
    workflow: string[];
    algorithms: Pair[];
    decisions: Pair[];
    challenges: Pair[];
    build: Pair[];
    stack: Pair[];
    status: { built: string[]; partial: string[]; planned: string[] };
    limits: string[];
    learned: string[];
    mine: string;
    mineNote?: string;
    team?: Pair[]; // who built which part, where known
  };
};

const catalogue: Project[] = [
  /* --------------------------------------------------------------- YAPP */
  {
    id: 'yapp',
    name: 'Yapp',
    caption: 'Real-time messaging',
    headline: 'Chat is simple.|Until it has to be instant.',
    year: '2026',
    badge: 'Where my backend journey began',
    chapter: 'First steps',
    when: 'Repository activity 20 Aug to 4 Sep 2026 · 12 commits',
    role: 'solo',
    roleLine: 'Solo, tutorial-guided learning project. All 12 commits are from my accounts.',
    visual: 'shots',
    shots: [
      { file: 'yapp-live.png', alt: 'Yapp sign-in screen, from the live deployment' },
    ],
    simple: {
      problem: 'A chat app only feels instant if every message arrives in order, reaches only the right person, and nobody else can read it.',
      does: 'A real-time messaging app. The code covers sign-up and sign-in, live one-to-one chat, typing indicators, read receipts, emoji reactions and file sharing.',
    },
    note: 'Screenshot of the live app’s sign-in screen.',
    links: [
      { label: 'Open the live app', href: 'https://yapp-tan.vercel.app' },
      { label: 'Yapp on GitHub', href: 'https://github.com/suprithdotenv/yapp' },
    ],
    deep: {
      kicker: 'Spring Boot · WebSocket · STOMP',
      motivation:
        'A tutorial-guided learning project. I followed tutorials and then experimented with the implementation to understand the full path of a real-time message: authenticate the connection, route to exactly one recipient, track state, and keep the server honest about who may do what.',
      flowTitle: 'Follow one message',
      flow: [
        { id: 'client', label: 'React client', sub: 'SockJS + STOMP', detail: 'Connects to /ws and sends its JWT in the STOMP CONNECT frame.' },
        { id: 'auth', label: 'Auth interceptor', sub: 'JWT on CONNECT', detail: 'A channel interceptor decodes the Bearer token before the session exists. No valid token, no connection.' },
        { id: 'broker', label: 'STOMP broker', sub: '/app in · /queue out', detail: 'Frames sent to /app/* reach controllers. Replies go to /user/queue/*, resolved per authenticated user, so each reaches only its recipient.' },
        { id: 'ctrl', label: 'Chat controller', sub: '/chat · /typing · /read', detail: '@MessageMapping handlers for messages, typing indicators and read receipts.' },
        { id: 'svc', label: 'Chat service', sub: 'store + status', detail: 'Saves the message with status SENT, and later marks messages READ when the recipient opens the conversation.' },
        { id: 'db', label: 'Database', sub: 'JPA entities', detail: 'Users, conversations, members, messages and reactions.' },
        { id: 'files', label: 'File sharing', sub: 'Cloudinary + rate limit', detail: 'Uploads go to Cloudinary. A sliding-window limiter allows 20 uploads per user per hour.' },
      ],
      workflowTitle: 'What happens when you press send',
      workflow: [
        'The client has already connected over SockJS and proved its identity with a JWT.',
        'It publishes the message to /app/chat.',
        'The controller hands it to the chat service, which stores it as SENT.',
        'The message is pushed to the recipient’s private queue, and a confirmation to the sender’s.',
        'Typing events and read receipts travel the same way over /typing and /read.',
        'When the recipient opens the chat, their messages become READ and the sender is told.',
      ],
      algorithms: [
        { k: 'Per-user routing', v: 'convertAndSendToUser resolves a destination from the authenticated principal, so a message can only reach its addressee.' },
        { k: 'Sliding-window rate limit', v: 'Each user has a queue of upload timestamps. Entries older than an hour are dropped; a 21st upload inside the window is refused.' },
        { k: 'Presence', v: 'An event listener updates online status and last-seen time when sockets connect and disconnect.' },
      ],
      decisions: [
        { k: 'JWT inside the STOMP frame', v: 'Browsers can’t set custom headers on a WebSocket upgrade, so the token travels in the first STOMP CONNECT frame and is verified before anything else.' },
        { k: 'Two ordered security filter chains', v: 'One chain covers /ws/**, a second covers the REST API. Order 1 and 2 keep neither from shadowing the other.' },
        { k: 'Simple in-memory broker', v: 'Spring’s simple broker keeps the stack small. The trade-off: it suits one instance, and scaling out would need an external broker.' },
      ],
      challenges: [
        { k: 'Identity on a persistent connection', v: 'REST can check a header per request. A socket authenticates once, so the check moved into a channel interceptor on CONNECT.' },
        { k: 'Abuse of file uploads', v: 'The upload limiter is per user and time-windowed, so one account can’t flood storage.' },
      ],
      build: [
        { k: 'Backend', v: 'Spring Boot and Spring Security with BCrypt and stateless JWT, in 59 Java classes across controllers, services, repositories, entities and DTOs.' },
        { k: 'Frontend', v: 'React single-page client, Vite build, a connection banner for connecting and reconnecting states.' },
        { k: 'Delivery', v: 'A Dockerfile for the backend and a client deployment on Vercel. Whether every feature above works end to end in that deployment has not been re-tested for this site.' },
      ],
      stack: [
        { k: 'Spring Boot', v: 'backend framework' },
        { k: 'STOMP / SockJS', v: 'messaging over WebSocket' },
        { k: 'JWT', v: 'stateless auth' },
        { k: 'JPA', v: 'persistence' },
        { k: 'Cloudinary', v: 'file storage' },
      ],
      status: {
        built: ['Registration and login', 'One-to-one real-time chat', 'Typing indicators', 'Read receipts (SENT, READ)', 'Reactions', 'Reply-to', 'Presence', 'File sharing'],
        partial: ['A DELIVERED status is defined in the model but not set yet'],
        planned: ['Group conversations', 'Message editing and deletion', 'Push notifications'],
      },
      limits: [
        'The in-memory STOMP broker suits a single instance; scaling out would need an external broker.',
        'A DELIVERED status exists in the model but is never set.',
        'The repository does not record which parts follow the tutorials, so I do not claim the architecture as my own design.',
      ],
      learned: [
        'A WebSocket authenticates once, not per request, so the JWT check moved into a channel interceptor on the STOMP CONNECT frame.',
        'Per-user destinations (/user/queue) are what keep a message from reaching anyone but its recipient.',
        'Two ordered Spring Security filter chains, one for /ws and one for the REST API, stop neither from shadowing the other.',
      ],
      mine: 'My first hands-on backend project. I started from tutorials and learned by implementing and experimenting. All 12 commits are from my accounts, but I did not design this architecture independently, and the repository does not record which parts follow the tutorials.',
    },
  },

  /* ------------------------------------------------------------ VOYAGEIQ */
  {
    id: 'voyageiq',
    name: 'VoyageIQ',
    caption: 'Maritime routing',
    headline: 'The ocean has no roads.|So I built one.',
    year: '2026',
    chapter: 'Geospatial engineering',
    when: 'First repository 4 Sep 2026 · engine republished 23 Nov 2026',
    role: 'solo',
    roleLine: 'Solo project. I wrote both versions: the first in Java and Spring Boot, then the Python rewrite.',
    visual: 'map',
    simple: {
      problem: 'A ship can’t sail in a straight line. Continents, canals and narrow straits are in the way.',
      does: 'VoyageIQ finds the shortest sailable route between two ports and checks every leg against real coastline.',
    },
    note: 'World map drawn from VoyageIQ’s own graph and port data. The route is a schematic of Shanghai to Rotterdam, not engine output.',
    links: [
      { label: 'Engine on GitHub', href: 'https://github.com/suprithdotenv/maritime-route-engine' },
      { label: 'Version 1 in Java', href: 'https://github.com/suprithdotenv/VoyageIQ' },
    ],
    deep: {
      kicker: 'Geospatial routing engine',
      motivation:
        'Land has road networks. The sea has none, so VoyageIQ builds one: a coarse global graph for fast search, then real coastline geometry to keep every segment honest.',
      flowTitle: 'Follow one route request',
      flow: [
        { id: 'snap', label: 'Snap to water', sub: 'nearest navigable water', detail: 'Origin and destination are validated and snapped to the nearest navigable water polygon, so a port on the coast starts at sea.' },
        { id: 'los', label: 'Line of sight', sub: '< 400 km, open water', detail: 'If the two points are close and nothing blocks the straight line, the graph is skipped and the direct route comes back immediately.' },
        { id: 'graph', label: 'Ocean graph', sub: '3,116 nodes · 10,718 edges', detail: 'A precomputed graph on a 3.5° grid. Every edge was validated against water polygons, so no edge crosses land.' },
        { id: 'path', label: 'Shortest path', sub: 'Dijkstra / A*', detail: 'NetworkX searches the graph. Edge weights are geodesic distances on the WGS-84 ellipsoid (pyproj), not flat-map distances.' },
        { id: 'choke', label: 'Chokepoints', sub: '7 corridors defined', detail: 'The coarse route is scanned for the passages it uses: Suez, Bab-el-Mandeb, Hormuz, Malacca, Gibraltar, Dover and Panama. Six are supported by the current data; Panama is flagged as a known data limitation.' },
        { id: 'refine', label: 'Refine corridor', sub: '200 km buffer · 3 levels', detail: 'A finer sub-graph is built only inside a 200 km corridor around the coarse route (3.5° to 1.0° to ultra-fine), so the path gets smoother and shorter without a global blow-up.' },
        { id: 'valid', label: 'Validate', sub: '42,029 water polygons', detail: 'Every segment of the final route is tested against OSM water polygons through a Shapely STRtree spatial index. A segment that touches land is rejected.' },
      ],
      workflowTitle: 'What happens to a request',
      workflow: [
        'POST /route with an origin and a destination.',
        'Both points are snapped to water; close pairs with a clear line of sight return immediately.',
        'Otherwise they join the global graph and Dijkstra / A* finds the coarse route.',
        'Chokepoints on the route are detected and reported.',
        'A corridor around the route is re-meshed at finer resolution and searched again.',
        'The refined route is validated segment by segment against the coastline.',
      ],
      algorithms: [
        { k: 'Hybrid search', v: 'Search is cheap on a coarse graph, but correctness needs geometry. The graph answers “which way”; the geometry answers “is it really water”.' },
        { k: 'Spatial index', v: 'Testing a segment against 42,029 polygons by brute force is far too slow. An STRtree (a tree of bounding boxes) narrows each test to the few polygons nearby.' },
        { k: 'Corridor re-meshing', v: 'Instead of refining the whole planet, only a 200 km band around the coarse path is re-meshed. Cost grows with route length, not with the size of the world.' },
      ],
      decisions: [
        { k: 'Geodesic distance (pyproj)', v: 'Flat-map distance drifts on long routes. The engine measures on the WGS-84 ellipsoid, aiming for sub-kilometre accuracy.' },
        { k: 'Hand-verified corridors', v: 'A 3.5° grid cannot represent a canal a few hundred metres wide, so Suez, Hormuz, Malacca and others use verified waypoint sequences.' },
        { k: 'Rebuilt in Python', v: 'Version 1 (Sep 2026) was Java / Spring Boot with a custom Dijkstra and regional graph builder. The Nov 2026 rewrite moved onto Shapely and NetworkX, which made geometry validation and corridor refinement practical.' },
      ],
      challenges: [
        { k: 'Narrow passages', v: 'Suez is a canal, not open sea. Dedicated corridor definitions, plus scripts that measure canal width and simplify the interior path, keep the route inside it.' },
        { k: 'Routes that cross land', v: 'Every segment is validated; graph edges that fail are dropped.' },
        { k: 'Scale', v: 'A line-of-sight shortcut for short hops, and refinement limited to a corridor.' },
      ],
      build: [
        { k: 'Backend', v: 'FastAPI service with POST /route, POST /route/debug and GET /health, Pydantic schemas, and a routing service that orchestrates snap, graph, refine and validate.' },
        { k: 'Frontend', v: 'React + TypeScript + Leaflet dashboard: pick ports or click the map, preset trade routes, toggles for coarse route, refined route and chokepoint overlays.' },
        { k: 'Tests', v: 'Five pytest modules: data loading, global routing, narrow passages, regional refinement and the API.' },
      ],
      stack: [
        { k: 'FastAPI', v: 'typed API, quick to test' },
        { k: 'NetworkX', v: 'graph search' },
        { k: 'Shapely', v: 'geometry + STRtree' },
        { k: 'pyproj', v: 'geodesic distance' },
        { k: 'React + Leaflet', v: 'map dashboard' },
      ],
      status: {
        built: ['Global routing', 'Three-level refinement', 'Chokepoint detection', 'REST API', 'Leaflet dashboard', 'pytest suite'],
        partial: ['Panama corridor: flagged as a data limitation'],
        planned: ['ML layer: AIS data, weather, ETA prediction'],
      },
      limits: [
        'Panama is flagged as a data limitation: the current data does not support that corridor.',
        'The ML layer (AIS data, weather, ETA prediction) is planned, not built.',
        'A 3.5° grid cannot represent a canal a few hundred metres wide, so narrow passages rely on hand-verified waypoint sequences.',
      ],
      learned: [
        'A coarse graph answers “which way” cheaply; geometry answers “is it really water”. Keeping the two apart kept search fast and results honest.',
        'A spatial index (an STRtree) turns a brute-force test against 42,029 polygons into a handful of nearby checks.',
        'Rewriting version 1 in Python changed what was practical: Shapely and NetworkX made geometry validation and corridor refinement far easier than extending a custom Java implementation.',
      ],
      mine: 'Sole author of both repositories. Built first in Java / Spring Boot, then rebuilt in Python / FastAPI.',
    },
  },

  /* ------------------------------------------------------------ RETRIEVA */
  {
    id: 'retrieva',
    name: 'Retrieva',
    caption: 'Document intelligence',
    headline: 'An answer you can check.|Page by page.',
    year: '2026',
    chapter: 'Document intelligence',
    when: 'Repository activity 29 Sep to 24 Nov 2026 · 16 commits',
    role: 'solo',
    roleLine: 'Solo project. All 16 commits are from my accounts.',
    visual: 'diagram',
    simple: {
      problem: 'Technical PDFs are long, often scanned, and hard to search. Asking an AI is fast, but you can’t tell whether it made the answer up.',
      does: 'Retrieva reads your documents, answers questions from them, and shows the pages behind each claim, or says it doesn’t know.',
    },
    note: 'Pipeline drawn from the code’s own parameters. Not a screenshot of the application.',
    links: [{ label: 'Retrieva on GitHub', href: 'https://github.com/suprithdotenv/Retrieva' }],
    deep: {
      kicker: 'Retrieval-augmented generation · started as “ASTRA Intel”',
      motivation:
        'Language models answer fluently whether or not the evidence exists. Retrieva retrieves first, answers only from what it found, and then checks its own answer against the pages.',
      flowTitle: 'Follow one question',
      flow: [
        { id: 'ingest', label: 'Ingest', sub: 'PyMuPDF · Tesseract OCR', detail: 'Text is read page by page. If a page has no text layer, it is rendered to an image and read with Tesseract OCR.' },
        { id: 'chunk', label: 'Chunk', sub: 'page-aware · ≤ 1,200 chars', detail: 'Each page is split into sentences, then packed into chunks of up to 1,200 characters, so every chunk keeps its page number.' },
        { id: 'embed', label: 'Embed', sub: 'MiniLM → pgvector', detail: 'Chunks are embedded with all-MiniLM-L6-v2 and stored in PostgreSQL with pgvector.' },
        { id: 'retrieve', label: 'Retrieve', sub: 'cosine ≤ 0.8 · top 12', detail: 'The question is embedded the same way. Chunks within cosine distance 0.8 are ranked and the closest 12 are kept.' },
        { id: 'rerank', label: 'Rerank', sub: 'cross-encoder · top 5', detail: 'A cross-encoder (ms-marco-MiniLM) reads the question and each chunk together and re-scores them. The best 5 go forward.' },
        { id: 'answer', label: 'Answer', sub: 'LLM · evidence only', detail: 'An LLM (via Groq) answers under strict rules: use only the evidence, cite pages as [Page X], and say when the exact fact isn’t there. Earlier turns of the conversation are included.' },
        { id: 'verify', label: 'Verify', sub: 'claims vs pages', detail: 'The answer is split into sentence claims. Each is matched to the retrieved chunks by content-word overlap. A claim counts as supported at 30% overlap.' },
      ],
      workflowTitle: 'From upload to a checked answer',
      workflow: [
        'Upload a PDF. Pages with no text layer are read with OCR.',
        'Pages become sentence-packed chunks that remember their page, and are embedded into pgvector.',
        'Ask a question. Candidate chunks are found by vector search, then reranked by a cross-encoder.',
        'The model writes an answer using only those chunks, citing pages.',
        'Each sentence is checked against the evidence. Confidence is the fraction of supported claims.',
        'The response returns the answer, its verification and the source pages.',
      ],
      algorithms: [
        { k: 'Two-stage retrieval', v: 'A fast bi-encoder finds 12 candidates cheaply; a slower cross-encoder, which reads question and chunk together, picks the best 5. Recall first, precision second.' },
        { k: 'Claim verification', v: 'confidence = supported claims ÷ all claims. An answer is “grounded” at 0.70 or above. Sentences like “Source: …” are ignored.' },
        { k: 'Abstention', v: 'If the answer says the information can’t be determined, the response is flagged as abstained instead of presented as an answer.' },
      ],
      decisions: [
        { k: 'Verify after generating', v: 'Prompt rules reduce invention, but only a separate check can catch it. The check runs on every answer.' },
        { k: 'Page-aware chunks', v: 'Chunks never cross a page, so every citation points to a real page a human can open.' },
        { k: 'Cosine cut-off', v: 'Chunks further than 0.8 from the question are excluded before reranking, so weak matches can’t reach the model.' },
      ],
      challenges: [
        { k: 'Scanned PDFs', v: 'Pages without text are rasterised at 2× and OCR’d, so scans are searchable like any other document.' },
        { k: 'An honest limit', v: 'Verification is lexical: it catches claims with no support, but not subtle contradictions. A semantic entailment check would be the next step.' },
      ],
      build: [
        { k: 'Backend', v: 'FastAPI with /upload, /search, /ask, /documents, /conversations, plus summaries and two-document comparison.' },
        { k: 'Frontend', v: 'React client for uploading, asking and reading sources.' },
        { k: 'Memory', v: 'Conversations are stored, and earlier turns are fed back so follow-up questions make sense.' },
      ],
      stack: [
        { k: 'PyMuPDF + Tesseract', v: 'text and OCR' },
        { k: 'sentence-transformers', v: 'embeddings and reranking' },
        { k: 'pgvector', v: 'vector search' },
        { k: 'FastAPI', v: 'API' },
        { k: 'React', v: 'client' },
      ],
      status: {
        built: ['PDF ingestion with OCR fallback', 'Semantic search', 'Cross-encoder reranking', 'Grounded answers with page citations', 'Claim verification and abstention', 'Summaries and comparison', 'Conversation memory'],
        partial: [],
        planned: ['Semantic entailment check for verification'],
      },
      limits: [
        'Claim verification is lexical (30% content-word overlap): it catches claims with no support, not subtle contradictions.',
        'Needs PostgreSQL with pgvector and an LLM API key to run, so there is no zero-setup demo.',
      ],
      learned: [
        'Retrieval has two jobs: a fast bi-encoder finds candidates (recall), a cross-encoder picks the best (precision).',
        'Asking a model to cite is not verification. A separate check of every claim against the retrieved chunks is.',
        'Chunks that never cross a page boundary make every citation point at a page a person can open.',
      ],
      mine: 'Sole author.',
    },
  },

  /* --------------------------------------------------------- ASTRA CHRONUS */
  {
    id: 'astra-chronus',
    name: 'ASTRA Chronus',
    caption: 'Predictive defence systems',
    headline: 'Predict the threat.|Before it moves.',
    year: '2026',
    chapter: 'Defence technology',
    when: 'Fork 23 Oct 2026 · pull request #11 merged 24 Oct 2026',
    role: 'contribution',
    roleLine: 'Contribution to a team project. My documented part is the IMM-EKF prediction baseline. The simulator is a teammate’s.',
    visual: 'radar',
    simple: {
      problem: 'A drone doesn’t announce where it’s heading. Defending against one means guessing its next moves before it makes them.',
      does: 'ASTRA Chronus is a simulation that tracks a drone, predicts its path, scores how dangerous it looks, and plans interceptions on a radar console.',
    },
    note: 'Schematic drawn for this site to show the pipeline. It is not a screenshot of the application.',
    links: [
      { label: 'Simulator on GitHub', href: 'https://github.com/reyyishreyas/Astra-chronus-ai-' },
      { label: 'ASTRA research pipeline', href: 'https://github.com/ASTRA-BMSIT/astra-chronus' },
    ],
    deep: {
      kicker: 'Collaborative project · ASTRA team, BMSIT&M',
      motivation:
        'A collaborative engineering project developed with the ASTRA team at BMSIT, exploring predictive intelligence, autonomous systems and counter-UAS simulation. The idea: do not only react to where a drone is, anticipate where it is going.',
      flowTitle: 'One tick of the simulation (0.1 s)',
      flow: [
        { id: 'motion', label: 'Drone motion', sub: '5 flight behaviours', detail: 'A generator advances the drone along a precomputed path: normal flight, loitering, hovering, evasive movement or fast approach.' },
        { id: 'radar', label: 'Radar telemetry', sub: '50-frame window', detail: 'Noisy position readings are collected into a sliding window of 50 frames: position, velocity, acceleration, speed, heading, turn rate and curvature.' },
        { id: 'class', label: 'Behaviour class', sub: 'rule-based heuristics', detail: 'Thresholds on speed, displacement and altitude variance label the flight mode. A neural classifier (Conv + BiGRU) is defined in the code but is not trained or shipped; the running system uses the rules.' },
        { id: 'threat', label: 'Threat score', sub: '0–100 · LOW to CRITICAL', detail: 'Base score for the behaviour, plus classifier confidence, speed, proximity to the protected zone and manoeuvre variance. The total is clipped to 100 and mapped to a level.' },
        { id: 'gru', label: 'GRU prediction', sub: '100 future waypoints', detail: 'After 50 frames of tracking, a 2-layer GRU (128 hidden units) predicts the path ahead, rolled out in batches. If the model can’t load, a kinematic fallback takes over and the API reports which one produced the path.' },
        { id: 'aim', label: 'Aim points', sub: 'time-of-flight matching', detail: 'For each predicted waypoint, compare when the drone gets there with how long a missile would take. The points where those times agree become aim points.' },
        { id: 'fire', label: 'Interceptors', sub: 'sequential · up to 9', detail: 'Virtual interceptors launch one at a time at 220 m/s along a straight line to their aim point. A hit is within 35 m. If all nine miss, or the drone reaches its destination, the mission fails.' },
        { id: 'ui', label: 'Radar console', sub: 'React + Vite · 3D canvas', detail: 'A mission-control UI polls the API each tick and draws live tracking, predicted paths, threat zones, interceptor paths and engagement status, with a threat timeline chart.' },
      ],
      workflowTitle: 'Mission phases',
      workflow: [
        'TRACKING (ticks 1–49): build the 50-frame telemetry window.',
        'PREDICTING (tick 50 onward): the GRU predicts 100 future waypoints and aim points are computed.',
        'INTERCEPT_FIRED: interceptors launch sequentially, one per target priority.',
        'TARGET_NEUTRALIZED: a hit within 35 m removes the drone from the airspace.',
        'FAILED: all nine miss, or the drone reaches its destination.',
      ],
      algorithms: [
        { k: 'Threat score', v: 'base(behaviour: 10 to 85) + 20 × confidence + speed (≤ 15) + proximity (≤ 15, linear across a 500 m zone) + manoeuvre variance (≤ 10), clipped to 100. LOW under 30, MEDIUM from 30, HIGH from 55, CRITICAL from 80.' },
        { k: 'Aim by time of flight', v: 'For each predicted point i, the drone arrives at (i + 1) × 0.1 s and a missile needs distance ÷ 220 m/s. The points with the smallest time error, kept apart from each other, become the aim points.' },
        { k: 'Long-horizon rollout', v: 'The GRU predicts a step at a time. For 100 steps it works in batches of 50, rebuilding velocity, acceleration, heading and turn rate from its own predictions so the next batch sees consistent inputs.' },
      ],
      decisions: [
        { k: 'Aim where it will be', v: 'Interceptors fly a straight line to a predicted point instead of chasing the current position. There is no guidance after launch, so the quality of the prediction decides the outcome.' },
        { k: 'A fallback that keeps the simulation alive', v: 'If the GRU fails, a kinematic extrapolator (median acceleration plus a coordinated-turn estimate) takes over, and the response labels the source as “model” or “kinematic_fallback”.' },
        { k: 'Sequential interception', v: 'Interceptors launch one at a time. The next one only goes once the previous has hit or missed, instead of firing every aim point at once.' },
      ],
      challenges: [
        { k: 'No real data', v: 'The model was trained on about 30,000 synthetically generated trajectories (roughly 25 GB, kept outside GitHub). Everything it knows comes from simulated flight physics.' },
        { k: 'Honest limits', v: 'The classifier is rule-based at runtime, some UI labels still say “LSTM” although the production model is a GRU, and there is no CI or Docker yet. The README says so itself.' },
      ],
      build: [
        { k: 'Backend', v: 'FastAPI with /api/init, /api/step, /api/reset and /api/health. PyTorch for the model, NumPy and pandas for data, scikit-learn for scaling.' },
        { k: 'Frontend', v: 'React + Vite console with a 3D canvas radar view and a threat timeline chart.' },
        { k: 'Training', v: 'AdamW with cosine annealing, 40 epochs, batch 128, early stopping. The demo needs only an 854 KB checkpoint.' },
      ],
      stack: [
        { k: 'PyTorch', v: 'GRU trajectory model' },
        { k: 'FastAPI', v: 'simulation API' },
        { k: 'NumPy', v: 'telemetry + physics' },
        { k: 'React + Vite', v: 'radar console' },
      ],
      status: {
        built: ['Tick-based simulation', 'Five drone behaviours', 'GRU path prediction', 'Rule-based classification', 'Threat scoring', 'Interceptor simulation', '3D radar console'],
        partial: ['Neural behaviour classifier: defined, not trained'],
        planned: ['Real-sensor integration is out of scope: this is a simulation'],
      },
      limits: [
        'The behaviour classifier is rule-based at runtime; the neural version is defined but not trained.',
        'The model was trained on synthetic trajectories only; there is no real flight data.',
        'Some interface labels still say “LSTM” although the production model is a GRU. There is no CI or Docker yet.',
      ],
      learned: [
        'A tuned filter baseline (IMM-EKF) gives a measuring stick for any learned predictor, so a neural model has to beat something real.',
        'With no guidance after launch, interception quality depends almost entirely on prediction quality, which is why the simulator is built around it.',
      ],
      mine: 'I’m on the ASTRA technical team that builds Chronus. In ASTRA’s research pipeline repository I wrote the IMM-EKF prediction baseline (706 lines plus 703 lines of tests, merged as PR #11).',
      mineNote: 'The simulator described above lives in a teammate’s repository, so I don’t claim any of it as my own.',
    },
  },

  /* ---------------------------------------------------------- NEXABILITY */
  {
    id: 'nexability',
    name: 'NexAbility',
    caption: 'Inclusive hiring',
    headline: 'Score the skills.|Not the disclosure.',
    year: '2026',
    badge: 'Top 5 teams, college level',
    chapter: 'Building beyond tutorials',
    when: 'Repository activity 27 Oct to 23 Nov 2026 · 25 commits',
    proof: 'Selected among the top 5 teams at college level to represent BMSIT',
    role: 'team',
    roleLine: 'Team of three. I set up the repository and built the backend platform.',
    visual: 'diagram',
    simple: {
      problem: 'Job platforms rarely say whether a workplace can support someone with a disability, so candidates apply blind or stay quiet.',
      does: 'NexAbility matches people to jobs on skills alone, and shows separately what each employer offers, with a direct way to ask for adjustments.',
    },
    note: 'Companion prototype shown: the Accessible Interview Room, a live deployment.',
    links: [
      { label: 'NexAbility on GitHub', href: 'https://github.com/suprithdotenv/nexability' },
      { label: 'Interview Room, live', href: 'https://accessible-interview-room.onrender.com/' },
    ],
    deep: {
      kicker: 'Team project · selected among the top 5 college teams',
      motivation:
        'Platforms usually fold “fit” and “accessibility” into one score or one badge. That either penalises people who disclose, or hides the gaps. NexAbility keeps them apart.',
      flowTitle: 'Follow one match request',
      flow: [
        { id: 'ui', label: 'React app', sub: 'React 19 · WCAG 2.2 AA contrast', detail: 'Candidate and employer interfaces. Access tokens are held in memory only, never in localStorage.' },
        { id: 'api', label: 'FastAPI platform', sub: 'auth · profiles · jobs', detail: 'The core service: authentication, candidate and employer profiles, jobs, applications, resumes, accommodation requests, validation and database sessions.' },
        { id: 'store', label: 'Object storage', sub: 'Supabase', detail: 'Private resume and job-description files. The API stores the file, then records it in the database.' },
        { id: 'ml', label: 'Matching service', sub: 'separate service · port 8001', detail: 'A standalone service that embeds resumes and jobs (768-dimensional E5 embeddings) and ranks matches by vector similarity.' },
        { id: 'db', label: 'PostgreSQL + pgvector', sub: 'Neon serverless', detail: 'Relational data and vector chunks live in one database, so similarity search can join straight to profiles.' },
        { id: 'rank', label: 'Ranking rule', sub: 'skills decide the rank', detail: 'ranking_score equals the professional match score. Accessibility compatibility is computed alongside it, shown beside each job and never added to the rank.' },
      ],
      workflowTitle: 'From résumé to ranked jobs',
      workflow: [
        'A candidate uploads a résumé PDF; the file goes to private storage and a record is created.',
        'The backend extracts text, splits it into chunks and stores 768-d vectors in pgvector.',
        'Clicking “AI match” asks the matching service for the candidate’s best jobs.',
        'It runs a cosine-similarity query and computes a professional match score from 0 to 100.',
        'Each job’s accessibility offering is evaluated separately against the needs the candidate chose to declare.',
        'Matches under the threshold (60 by default) drop out; the top seven come back, enriched with the company profile.',
      ],
      algorithms: [
        { k: 'Two scores, never mixed', v: 'Professional fit (skills, experience, semantic similarity) alone decides rank. Accessibility is the average of each declared need’s status: AVAILABLE 100, ON_REQUEST 75, NOT_SPECIFIED 40, UNAVAILABLE 0. It is displayed, not blended in.' },
        { k: 'Semantic matching', v: 'Résumés and jobs are chunked and embedded as 768-dimensional vectors. pgvector’s cosine-distance operator finds the closest chunks.' },
        { k: 'Token rotation', v: 'Access tokens last 15 minutes and refresh tokens 7 days. Each refresh issues a new pair and checks a revocation table, so a stolen refresh token has a short life.' },
      ],
      decisions: [
        { k: 'Four statuses, not a yes/no badge', v: 'Silence is not the same as “no”. NOT_SPECIFIED is its own state, so gaps stay visible and an accommodation can be requested.' },
        { k: 'ML as a separate service', v: 'Embedding models are heavy. Keeping them out of the API process keeps sign-in and CRUD fast, and lets the service be developed and deployed on its own.' },
        { k: 'Vectors inside Postgres', v: 'pgvector keeps embeddings beside the relational data they join with, instead of running a second database.' },
      ],
      challenges: [
        { k: 'Three people, three layers', v: 'Work was split along service boundaries (frontend, backend, ML) with a REST contract between them. The backend has GitHub Actions CI, and pull requests get CodeRabbit review.' },
        { k: 'Privacy by design', v: 'Disclosure is voluntary. Candidates declare needs on their own terms, and the ranking function never reads them.' },
      ],
      build: [
        { k: 'Backend', v: 'FastAPI + SQLAlchemy 2.0. Argon2 password hashing, JWT access and refresh tokens, email OTP, Google OAuth, Supabase storage.' },
        { k: 'Frontend', v: 'React 19 single-page app with an in-memory auth guard and token refresh on 401.' },
        { k: 'ML', v: 'Standalone matching service: chunking, E5 embeddings, vector store access, ranking.' },
      ],
      stack: [
        { k: 'FastAPI', v: 'platform API' },
        { k: 'SQLAlchemy', v: 'data layer' },
        { k: 'pgvector', v: 'vector similarity' },
        { k: 'Argon2 + JWT', v: 'authentication' },
        { k: 'React 19', v: 'accessible UI' },
      ],
      status: {
        built: ['Authentication, OTP, OAuth', 'Candidate and employer profiles', 'Jobs and applications', 'Résumé ingestion', 'Semantic matching', 'Accommodation requests'],
        partial: ['AI agents (accommodation interview, candidate intelligence)'],
        planned: ['Video interviews'],
      },
      limits: [
        'The AI agents (accommodation interview, candidate intelligence) are partial.',
        'Video interviews are planned, not built.',
        'Accessibility compatibility depends on what employers declare; NOT_SPECIFIED stays visible rather than being guessed.',
      ],
      learned: [
        'Splitting work along service boundaries (frontend, backend, ML) with a REST contract between them let three people build in parallel.',
        'Keeping accessibility as a displayed, separate score avoids both penalising disclosure and hiding gaps.',
        'Rotating refresh tokens against a revocation table limits how long a stolen token is useful.',
      ],
      team: [
        { k: 'Suprith Shetty', v: 'Repository setup and the backend platform: APIs, storage, authorization' },
        { k: 'Apeksha Devadiga', v: 'Frontend' },
        { k: 'Anushka Uppin', v: 'ML matching service' },
      ],
      mine: 'Team of three. I set up the repository and built the backend platform: APIs, storage and authorization. Apeksha Devadiga built the frontend and Anushka Uppin built the ML matching service.',
      mineNote: 'About 3,800 lines of the backend by git blame.',
    },
  },

  /* ------------------------------------------------- ACCESSIBLE INTERVIEW ROOM */
  {
    id: 'interview-room',
    name: 'Accessible Interview Room',
    caption: 'Captions + sign-language avatar',
    headline: 'A hearing interviewer. A Deaf candidate.|One room.',
    year: '2026',
    badge: 'Prototype · signs pending ISL review',
    chapter: 'Engineering for accessibility',
    when: 'Repository activity 2 to 3 Nov 2026 · 7 commits',
    role: 'solo',
    roleLine: 'Solo prototype. All 7 commits are from my accounts.',
    visual: 'shots',
    shots: [
      { file: 'room-signing.png', alt: 'Four frames of the 3D avatar mid-sign, from the live Accessible Interview Room' },
      { file: 'room-gloss.png', alt: 'The live app’s interpreter panel: the English caption, the gloss YOU INTRODUCE YOURSELF and the fingerspelling indicator.' },
    ],
    simple: {
      problem: 'A Deaf or hard-of-hearing candidate can’t follow a spoken interview without captions or an interpreter.',
      does: 'The interviewer speaks. The room shows live English captions and a 3D avatar that signs the sentence, using signs authored for this project.',
    },
    note: 'Frames are screenshots of the live app, captured 5 December 2026. The avatar is a Mixamo model, which is not redistributed on this site. A screen recording is to follow.',
    links: [
      { label: 'Open the live room', href: 'https://accessible-interview-room.onrender.com/' },
      { label: 'Source on GitHub', href: 'https://github.com/suprithdotenv/accessible-interview-room' },
    ],
    deep: {
      kicker: 'React · Three.js · Web Speech API · WebRTC',
      motivation:
        'Turn a spoken sentence into something a Deaf candidate can follow as it happens, in two ways at once: written captions and a signing avatar.',
      flowTitle: 'Follow one sentence',
      flow: [
        { id: 'speech', label: 'Speech recognition', sub: 'browser Web Speech API', detail: 'Interim text shows as live captions. A sentence is finalised at ? . ! or after an 850 ms pause, and repeats within 3 seconds are dropped.' },
        { id: 'gloss', label: 'Text to ISL gloss', sub: 'rule-based, no LLM', detail: 'Hand-written rules drop is/am/are and stopwords, reorder toward subject-object-verb, lemmatise verbs, and put negation and question words last. A separate path handles Hindi input.' },
        { id: 'queue', label: 'Sentence queue', sub: 'first in, first out', detail: 'The avatar finishes one sentence and returns to a neutral pose before the next. The panel labels sentences SIGNING, QUEUED and WAITING.' },
        { id: 'avatar', label: 'Avatar player', sub: 'Three.js on a Mixamo rig', detail: 'Each sign is a table of bone rotations applied to the skeleton. A word with no table is fingerspelled with the 26 authored A to Z tables.' },
        { id: 'room', label: 'Room and captions', sub: 'WebRTC + WebSocket', detail: 'Two-person rooms with WebSocket signalling, a live caption feed and a transcript drawer. The code also contains a LiveKit service module.' },
      ],
      workflowTitle: 'From a spoken sentence to a sign',
      workflow: [
        'The interviewer says “Can you introduce yourself?”. Captions appear while they speak.',
        'At the question mark the sentence is finalised and handed to the converter.',
        'The converter returns a gloss: YOU INTRODUCE YOURSELF (as shown in the live app).',
        'The queue holds it; the panel marks the sentence SIGNING.',
        'YOU has a dedicated authored sign. INTRODUCE and YOURSELF have none in the sign tables, so the avatar fingerspells them letter by letter.',
        'The avatar returns to rest and the next queued sentence begins.',
      ],
      algorithms: [
        { k: 'Sentence finalisation', v: 'Speech engines emit short fragments. Waiting for punctuation or an 850 ms pause stops the avatar restarting on “Can you…” and then “introduce yourself”.' },
        { k: 'Gloss ordering', v: 'English is subject-verb-object. The converter reorders toward the subject-object-verb order the project assumes for ISL, with question words last. That assumption is the project’s own and has not been reviewed by a signer.' },
        { k: 'Fingerspelling fallback', v: 'Any token without a word table is spelled with the A to Z tables, so no word is silently dropped.' },
      ],
      decisions: [
        { k: 'Authored signs, not motion capture', v: 'Signs are bone-rotation tables. That keeps the model and data small and editable, but each sign is only as accurate as its author’s reading of ISL.' },
        { k: 'Load the 3D model once', v: 'An earlier version reloaded the 2.2 MB model on every state change and lagged. The scene now loads once and uses ref-bound callbacks.' },
        { k: 'One sentence at a time', v: 'A strict queue stops animations from overlapping and keeps the signing readable.' },
      ],
      challenges: [
        { k: 'Lag from reloading the model', v: 'Callbacks in the effect’s dependency list disposed and rebuilt the WebGL context during animation. Fixed with an empty dependency list.' },
        { k: 'Fragmented speech', v: 'Partial recognition results (“Can you”, then “introduce yourself”) caused restarts. Fixed by finalising on punctuation or a pause.' },
      ],
      build: [
        { k: 'Client', v: 'React 19, TypeScript, Vite 8 and Tailwind v4, with a Three.js avatar.' },
        { k: 'Server', v: 'A Node server with WebSocket signalling, deployed on Render.' },
        { k: 'Checks', v: 'Node test scripts for the queue, the gloss engine and technical interview questions are in the repository.' },
      ],
      stack: [
        { k: 'Three.js', v: '3D avatar' },
        { k: 'Web Speech API', v: 'captions' },
        { k: 'WebRTC', v: 'two-person rooms' },
        { k: 'React + TypeScript', v: 'client' },
      ],
      status: {
        built: ['Live English captions', 'Sentence queue with SIGNING, QUEUED and WAITING states', 'Rule-based English to gloss converter', 'Avatar signing with fingerspelling fallback', 'Two-person rooms over WebRTC'],
        partial: ['About 280 authored word signs, all marked needs-ISL-review in the code', 'Gloss output has rough edges, for example “Tell me about your experience” becomes I YOUR EXPERIENCE TELL'],
        planned: ['Review of every sign by an ISL signer'],
      },
      limits: [
        'The sign mappings are not validated by an ISL signer, so this is not a validated ISL translation system.',
        'The gloss has rough edges: “Tell me about your experience” becomes I YOUR EXPERIENCE TELL.',
        'The avatar is a Mixamo model whose redistribution terms have not been established, so it is not bundled here.',
      ],
      learned: [
        'Callbacks in an effect’s dependency list rebuilt the WebGL context on every state change. Loading the model once and using ref-bound callbacks removed the lag.',
        'Speech recognition emits fragments. Deciding when a sentence is finished (punctuation or an 850 ms pause) is a design decision, not a detail.',
      ],
      mine: 'All 7 commits are from my accounts (2 and 3 November 2026). The sign mappings are mine to document but have not been validated by an ISL signer, so this is not a validated ISL translation system.',
      mineNote: 'The avatar model is Adobe Mixamo’s Y Bot; redistribution permission has not been established, so it is not bundled here.',
    },
  },


  /* --------------------------------------------------------------- ORBIT */
  {
    id: 'orbit',
    name: 'ORBIT',
    caption: 'Incident investigation',
    headline: 'The AI proposes.|The evidence decides.',
    year: '2026',
    badge: 'CodeRed’26 hackathon project',
    chapter: 'Observability and AI',
    when: 'Repository activity 6 to 13 Dec 2026 · 85 commits',
    role: 'team',
    roleLine: 'Team of four. 69 of the 85 commits are from my accounts; teammates built the Gemini hardening, observability and hosting pieces listed below.',
    visual: 'shots',
    shots: [
      { file: 'orbit-command-center.png', alt: 'The Command Center page: an active critical incident where Payment is failing and one other service is affected, above a service dependency map.' },
      { file: 'orbit-incident.png', alt: 'An incident page for a failing cart service, with a five-stage progress line, grouped alerts and the rule that fired for each.' },
    ],
    simple: {
      problem: 'When one microservice fails, an engineer has to dig through metrics, logs, traces and cluster events to find out why. An AI can summarise that quickly, but it can also state a cause the data never showed.',
      does: 'ORBIT watches a demo shop (Google’s Online Boutique on a local Kubernetes cluster), turns anomalies into incidents, gathers redacted evidence, lets an AI model propose root causes, and checks each claim against the stored evidence. An engineer makes the decisions.',
    },
    note: 'Screenshots of the running dashboard, taken from the repository’s verification folder on 7 and 8 December 2026. The interface was named TRACE then and was renamed ORBIT later.',
    links: [{ label: 'ORBIT on GitHub', href: 'https://github.com/suprithdotenv/microservices-root-cause-analysis' }],
    deep: {
      kicker: 'Observability · anomaly detection · evidence-checked AI',
      motivation:
        'ORBIT answers a cloud incident investigation problem statement from CodeRed’26 (Niveus PS-02). The question it keeps returning to: how can a language model propose root causes without being allowed to invent evidence? Its answer is to give every piece of evidence a stable ID, and to check every claim against those records in plain code, with no model involved.',
      flowTitle: 'Follow one incident',
      flow: [
        { id: 'observe', label: 'Observe', sub: 'OTel · Prometheus · Loki · Jaeger', detail: 'OpenTelemetry collects traces, pod logs and Kubernetes events. Prometheus holds metrics (including span-derived ones), Loki holds logs and events, Jaeger holds traces, and kube-state-metrics reports pod state.' },
        { id: 'detect', label: 'Detect', sub: 'MAD + EWMA · 30 s', detail: 'A worker polls Prometheus every 30 seconds. Robust statistics (MAD z-score with an EWMA trend check, three consecutive abnormal checks) plus a few immediate rules raise anomaly events. These are plain statistics, not a trained model.' },
        { id: 'group', label: 'Group', sub: 'call-graph aware', detail: 'An alert joins an incident only if that incident is still active and the alerting service is the incident’s own service or a direct caller or callee of it, per the topology file. Unrelated faults stay separate incidents.' },
        { id: 'evidence', label: 'Gather evidence', sub: 'EV-001, EV-002 …', detail: 'For each incident the evidence engine collects metrics, logs, traces and cluster events for every affected service. Each record gets a stable ID per incident and is redacted before it is stored. Refreshes add records and never renumber existing ones.' },
        { id: 'investigate', label: 'Investigate', sub: 'Gemini · up to 3 rounds', detail: 'An optional Gemini model proposes hypotheses and can ask for more evidence through a validated request vocabulary, within a token budget. Without an API key the investigation is reported as unavailable, with no invented hypotheses.' },
        { id: 'verify', label: 'Verify', sub: 'deterministic, no model', detail: 'Each claim is checked: the cited evidence IDs exist, a quoted string appears in the record, numbers match, timestamps fit the incident window, and the evidence supports the statement. Outcomes are VERIFIED, CONTRADICTED, NEEDS_MORE_EVIDENCE or UNVERIFIABLE.' },
        { id: 'decide', label: 'Decide', sub: 'engineer in the loop', detail: 'The engineer confirms, corrects or rejects a hypothesis and approves, rejects or defers a remediation. Approval is recorded. ORBIT does not run the fix.' },
        { id: 'recover', label: 'Recover', sub: 'verified from telemetry', detail: 'After the engineer applies a change, recovery is verified from live telemetry (three consecutive healthy checks), never assumed.' },
      ],
      workflowTitle: 'From a failing service to a checked answer',
      workflow: [
        'A fault is injected (or simply happens) in one of the twelve Online Boutique services. Metrics, logs, traces and events keep flowing into the observability stack.',
        'The worker scores each metric against its own history. A rule or a sustained statistical deviation raises an alert.',
        'The incident manager groups alerts that follow the call graph into one incident, so a failing payment service and its callers become one story.',
        'The evidence engine collects redacted records and labels each with an ID such as EV-007, together with the state of each source (OK, EMPTY, ERROR or SAMPLED).',
        'The engineer starts an investigation. Gemini proposes hypotheses that cite evidence IDs, and may request more evidence.',
        'The verifier checks every claim against the stored records. The engineer reads the checked result, decides, and applies any fix outside ORBIT. Recovery is then confirmed from telemetry.',
      ],
      algorithms: [
        { k: 'Robust anomaly detection', v: 'z = 0.6745 × (x − median) ÷ MAD, flagged above 3.5 and confirmed by an EWMA trend, after three consecutive checks. The three checks are scored against the same earlier baseline, so a restarted worker reaches the same answer as one that ran continuously. Extreme sustained deviations (z ≥ 20 and at least 5× the median) confirm in two checks.' },
        { k: 'Critical rules with noise guards', v: 'Error rate of at least 20% fires immediately, but only with real traffic (0.05 requests/s) and at least three failed calls in the last minute, because one failure out of three calls is “33%”. Memory at 95% and three restarts in five minutes also fire. Statistical memory alerts need an absolute floor of 80%.' },
        { k: 'Claim verification', v: 'Five checks per claim: IDs exist, quote matches, numbers match, timestamps fit the window, evidence supports the statement. A genuine record does not prove a cause, so a causal claim is never marked VERIFIED. The best it can reach is a supported hypothesis: at least two independent sources and nothing contradicting.' },
      ],
      decisions: [
        { k: 'Stable evidence IDs shared with the model', v: 'The same EV-nnn strings are what Gemini cites and what the verifier looks up, so a citation is mechanically checkable. IDs never change once issued.' },
        { k: 'Read-only by default', v: 'Evidence adapters send GET requests only, through a proxy that rejects anything else. Remediation commands pass an allow-list gate (scale, rollout restart or undo, set resources or env on one known deployment) and are shown, not run. Execution is off unless explicitly enabled.' },
        { k: 'Explicit source states', v: 'Every retrieval reports OK, EMPTY, ERROR or SAMPLED. A source that failed is never reported as “nothing found”.' },
        { k: 'Redaction twice', v: 'Payment-card data is redacted in the log collector before it reaches Loki, and again in the backend before evidence is stored or sent to a model.' },
        { k: 'Grouping follows failure propagation', v: 'Alerts group along direct caller and callee links, and a service’s own incident wins over a neighbour match, so unrelated faults are not merged.' },
      ],
      challenges: [
        { k: 'False alarms at low traffic', v: 'A rate means little on a handful of calls. The error-rate rule needs a traffic floor and a minimum number of failed calls, and statistical alerts on rate metrics need real traffic.' },
        { k: 'Faults that are over before three checks', v: 'A fault 200× the normal latency can be rolled back before three 30-second checks pass. The fast-confirmation rule covers extreme, sustained deviations only; ordinary drift keeps the three-check rule.' },
        { k: 'Pod replacement between scrapes', v: 'A replacement pod can turn Ready between two 15-second scrapes, so a pod failure is detected from either a failed readiness check or a pod younger than two minutes.' },
        { k: 'Incomplete tracing', v: 'Only 7 of the 10 application services emit traces, so some dependency edges are inferred rather than observed. The UI marks declared-but-never-seen edges differently.' },
      ],
      build: [
        { k: 'Backend', v: 'FastAPI with SQLAlchemy and Alembic migrations, a 30-second monitoring worker, SQLite in WAL mode (PostgreSQL support was added for hosting), and security headers, an optional API token and a mutating-request rate limit.' },
        { k: 'Frontend', v: 'Next.js 16 and React 19 with Tailwind 4: Command Center service map, incident pages with Summary, Evidence, Investigation and Response tabs, an evidence explorer with copyable IDs, and an Admin Control Center for fault injection.' },
        { k: 'Infrastructure', v: 'A local kind cluster running Google’s Online Boutique, plus manifests for Jaeger, Prometheus, Loki, an OpenTelemetry gateway, log and event collectors, and a least-privilege service account for fault injection.' },
        { k: 'Tests', v: 'A pytest suite (the README reports about 390 tests, with a throw-away database and no live telemetry) and a Playwright end-to-end suite that its commit history describes as 76 checks across desktop, tablet and phone widths.' },
      ],
      stack: [
        { k: 'FastAPI', v: 'API and worker' },
        { k: 'Prometheus · Loki · Jaeger', v: 'metrics, logs, traces' },
        { k: 'OpenTelemetry', v: 'collection' },
        { k: 'Kubernetes (kind)', v: 'demo cluster' },
        { k: 'Gemini', v: 'proposes hypotheses' },
        { k: 'Next.js · React 19', v: 'web UI' },
      ],
      status: {
        built: ['Observability stack on a kind cluster', 'Statistical and rule-based detection', 'Incident grouping and lifecycle', 'Evidence engine with stable IDs and source states', 'Gemini investigation loop and claim verifier', 'Remediation safety gate and approval workflow', 'Admin Control Center with five reversible fault scenarios', 'Web UI checked at desktop, tablet and phone sizes'],
        partial: ['Live Gemini has run first-round investigations. Follow-up rounds were tested with a mocked transport only.', 'The automatic recovery lifecycle is implemented and tested but off by default, and has not been exercised on a live recovery.'],
        planned: ['Evaluation against a one-shot baseline: not run yet'],
      },
      limits: [
        'Authentication is a single shared token, not per-user identity.',
        'Prometheus keeps 2 hours, Loki 6 hours and Jaeger holds up to 4,000 traces in memory, so history is lost on restart.',
        'The database is SQLite unless the hosted PostgreSQL configuration is used.',
        'Only 7 of 10 services emit traces, and span-derived metrics do not exist for the cart, shipping and ad services. They show “no data”, never zero.',
        'Raw pod logs still exist on the kind node, outside Loki and ORBIT.',
      ],
      learned: [
        'Why a model needs a checker that is not a model: prompt rules reduce invention, but only a separate comparison against stored records can catch it.',
        'Statistical detection needs guards (traffic floors, absolute thresholds) as much as it needs a clever statistic, or it raises incidents nobody cares about.',
        'Reporting “source failed” differently from “nothing found” is the difference between an honest tool and a misleading one.',
        'Working in a team of four on one repository: shared interfaces, pull requests and documents that record what is verified and what is not.',
      ],
      mine: 'Most of the repository history is from my accounts (69 of 85 commits): detection, incident grouping, the evidence engine, the investigation loop and claim verifier, the safety gate, the Admin Control Center, the first frontend dashboard and its redesign with Playwright end-to-end tests, and the deployment and reliability scripts.',
      mineNote: 'Summarised from the commit history. The hackathon team divided the work into four “member” parts, and I have not claimed more than the commits show.',
      team: [
        { k: 'Suprith Shetty', v: 'Backend core, detection and grouping, evidence engine, investigation loop and verifier, safety gate, fault injection, first frontend and its tests, deployment scripts' },
        { k: 'anushkauppin-dev (Anushka Uppin)', v: 'Gemini structured output, verifier fixes and evaluation harness; a redesigned frontend (later renamed ORBIT)' },
        { k: 'somanjali', v: 'Alert cooldown, the structured evidence package, PostgreSQL support and hosting configuration' },
        { k: 'shreyamishra6303 (Shreya)', v: 'Observability and telemetry checks, Kubernetes events collector, the public-hosting password gate' },
      ],
    },
  },

  /* ---------------------------------------------------------- MALLEHAADI */
  {
    id: 'mallehaadi',
    name: 'MalleHaadi',
    caption: 'Flood-aware walking routes',
    headline: 'A map shows the way.|Not what you’ll wade through.',
    year: '2026',
    badge: 'Hackathon prototype',
    chapter: 'Geospatial and community data',
    when: 'Repository activity 15 Dec 2026 · 39 commits',
    role: 'team',
    roleLine: 'Built by Team Orbito Core. The repository’s 39 commits are all from my account; the history does not record how the work was split.',
    visual: 'shots',
    shots: [
      { file: 'mallehaadi-route.jpg', alt: 'The route assessment view: a recommended walking route from KR Market to Cubbon Park in Bengaluru passing the KR Circle underpass, with the reasons and the evidence limits written out beside a 3D map.' },
      { file: 'mallehaadi-report.jpg', alt: 'Step one of five in the community report flow: choosing what happened, such as waterlogging, a flooded underpass or a fallen tree, above a map of Bengaluru with underpass markers.' },
    ],
    simple: {
      problem: 'A map shows where to go, but not what you may meet on the way: a flooded road, a waterlogged underpass, a stretch that goes under every monsoon.',
      does: 'MalleHaadi plans walking routes in Bengaluru and weighs them against rain forecasts, flood history, underpass vulnerability and reports from people on the street. It recommends a route and explains the reasons, the limits and what evidence is missing.',
    },
    note: 'Screenshots of the running app from the repository’s README. The community reports shown include demo data, and the app says so on screen.',
    links: [{ label: 'MalleHaadi on GitHub', href: 'https://github.com/suprithdotenv/MalleHaadi' }],
    deep: {
      kicker: 'FastAPI · PostGIS · GraphHopper · MapLibre',
      motivation:
        'A hackathon prototype for safer urban mobility in a city where monsoon rain regularly floods underpasses. The core idea is to be honest about evidence. A route with no reports is not “clear”, it is “unknown”, and the app says what it does and does not know.',
      flowTitle: 'Follow one route request',
      flow: [
        { id: 'routes', label: 'Candidate routes', sub: 'GraphHopper on OpenStreetMap', detail: 'GraphHopper returns candidate walking (and driving) routes. The backend segments each road path so evidence can be attached to the stretch it applies to.' },
        { id: 'annotate', label: 'Annotate segments', sub: 'weather · history · underpasses · reports', detail: 'Each segment is matched to Open-Meteo rain (forecast and ERA5 history), cited historical flood records, mapped underpasses and community reports. Missing data is listed as missing, not filled in.' },
        { id: 'status', label: 'Segment status', sub: 'BLOCKED > UNCERTAIN > CLEAR > UNKNOWN', detail: 'A pure function assigns each segment a status in that precedence. Weather and flood history never change the status by themselves; only ground evidence does.' },
        { id: 'eligible', label: 'Route eligibility', sub: 'BLOCKED or UNCERTAIN are out', detail: 'A route is eligible unless a segment is BLOCKED (a credible critical obstruction) or UNCERTAIN (an unconfirmed hazard report). A route with no reports can still be recommended, with a limited-evidence disclosure.' },
        { id: 'rank', label: 'Rank', sub: 'CLEAR above UNKNOWN', detail: 'Eligible routes are ranked by tier first (fresh passable observations beat unknown), then by duration plus 0.1 × distance plus a configurable weather and vulnerability penalty. The README calls the penalty a heuristic cost, not a probability of flooding.' },
        { id: 'explain', label: 'Recommend and explain', sub: 'reasons · limits · missing evidence', detail: 'The response includes why the route won, which warnings apply and which evidence is missing. A WebSocket pushes updates when new reports change a nearby journey.' },
      ],
      workflowTitle: 'From a hazard report to a changed route',
      workflow: [
        'A citizen reports a hazard in five steps: what happened, where (a draggable pin), a photo, details and review.',
        'The API stores the report as pending and returns at once. An assessment pipeline then runs in the background.',
        'A vision model looks at the photo without being told the reported category. Open-Meteo rain from 6 hours before to 2 hours after is checked. Similar reports within 300 m and 2 hours from other contributors are counted.',
        'The three sources are combined by rules, never averaged, into one of AI_SUPPORTED, COMMUNITY_CORROBORATED, INCONCLUSIVE, CONTRADICTED or NEEDS_REVIEW.',
        'Journeys near the report are re-evaluated. A corroborated critical report can make a segment BLOCKED; a contradicted one can never block anything.',
        'A report.assessed message goes out over WebSocket and the recommended route updates.',
      ],
      algorithms: [
        { k: 'Segment decision', v: 'BLOCKED needs a credible (corroborated, or two independent) fresh critical report. UNCERTAIN covers any fresh hazard report, conflicting evidence or a lone critical report. CLEAR needs a fresh passable observation within 100 m. Everything else is UNKNOWN.' },
        { k: 'Report freshness', v: 'Reports are fresh for 3 hours, aging up to 12 hours, then ignored as stale. Duplicates of a report in the same match set are ignored too.' },
        { k: 'Three independent sources, combined by rules', v: 'Visual, weather and community assessments are separate signals. Thresholds (300 m, 2 hours, at least one independent other contributor) are environment variables, and anonymous reports are not counted as independent by default.' },
      ],
      decisions: [
        { k: 'Unknown is not clear', v: 'No reports means conditions are unknown. The absence of evidence is never read as safety, and every recommendation carries its missing evidence.' },
        { k: 'AI assessment is assistance, not verification', v: 'It is labelled that way in the UI, kept separate from community votes, and never authenticates a photo, its time or its location. Without a vision model the app uses a clearly labelled demo fallback.' },
        { k: 'Pure decision functions', v: 'The segment decision, the report combination and the weather classification take plain data and do no I/O, so they are unit-tested without a database or network.' },
        { k: 'Vector tiles from PostGIS', v: 'Martin serves road and underpass tiles straight from the database to MapLibre. The 3D view loads only when opened.' },
      ],
      challenges: [
        { k: 'Honest recommendations from sparse data', v: 'Most places have no recent reports. The eligibility rules let a route with no reports win while disclosing that, instead of refusing to recommend anything.' },
        { k: 'Testing without damaging real data', v: 'The integration and browser tests call /demo/reset, which deletes stored reports and photos. The README tells you to run them against a separate instance on port 8020.' },
        { k: 'Uneven map data', v: 'Only buildings with a mapped height are drawn in 3D, roughly 2 in 100 across the city, so the 3D view is not a digital twin.' },
      ],
      build: [
        { k: 'Backend', v: 'FastAPI and Pydantic with WebSocket updates, a PostGIS access layer, OSM import and SQL migrations, and a gazetteer for Bengaluru place search. Services cover routing, weather, history, underpasses, reports, verification, vision and simulation.' },
        { k: 'Frontend', v: 'React 19, TypeScript, Vite and Tailwind, with MapLibre GL, GSAP and Framer Motion: trip planner, weather, flood and underpass views, a report flow, turn-by-turn navigation with a simulated GPS, a what-if simulator and an Explore in 3D mode.' },
        { k: 'Infrastructure', v: 'Docker Compose for PostGIS, the Martin tile server and GraphHopper, plus an osmium import script.' },
        { k: 'Tests', v: 'Eight backend unit-test files (decision engine, geo model, report verification, route eligibility, weather provenance and more), API, routing and simulation tests, and Playwright browser journeys.' },
      ],
      stack: [
        { k: 'FastAPI', v: 'API and WebSockets' },
        { k: 'PostGIS · Martin', v: 'spatial data and tiles' },
        { k: 'GraphHopper', v: 'walking routes' },
        { k: 'Open-Meteo', v: 'forecast and ERA5 history' },
        { k: 'MapLibre GL', v: 'map and 3D view' },
        { k: 'React + TypeScript', v: 'client' },
      ],
      status: {
        built: ['Pedestrian-first route comparison with reasons', 'Weather, flood-history and underpass layers', 'Community report flow with AI-assisted assessment', 'Live turn-by-turn navigation with a simulated GPS', 'What-if simulator (heavy rain, closed underpass)', 'Explore in 3D with a 360° tour', 'Backend, API and browser test suites'],
        partial: ['Vision analysis uses a labelled demo fallback unless a vision model is configured'],
        planned: [],
      },
      limits: [
        'Weather is a model grid estimate, not a measurement at a specific street.',
        'Flood records mark places that flooded before. They do not predict flooding today.',
        'Community reports are unverified unless corroborated, and the demo data is synthetic.',
        'It is a hackathon prototype. The repository links no public deployment; it runs locally with Docker Compose.',
      ],
      learned: [
        'How to model “we do not know” as a first-class state, so a recommendation can be useful and honest at once.',
        'Keeping decision logic pure and separate from I/O makes a rules engine testable without a database.',
        'Combining signals by explicit rules rather than a score makes it possible to explain why a report was or was not trusted.',
        'Geospatial plumbing: segmenting road paths, spatial queries in PostGIS and serving vector tiles.',
      ],
      mine: 'The repository history is under my account: 39 commits covering the backend services, the PostGIS and GraphHopper infrastructure, the React frontend, the browser tests and the documentation.',
      mineNote: 'The README credits Team Orbito Core and the history does not show how the work was divided between teammates, so I do not claim sole authorship.',
    },
  },

  /* ------------------------------------------------------ OUTREACH STUDIO */
  {
    id: 'outreach-studio',
    name: 'Outreach Studio',
    caption: 'Outreach with a human in the loop',
    headline: 'Automation with a brake.|Nothing sends unreviewed.',
    year: '2026',
    chapter: 'Full-stack with guardrails',
    when: 'Repository activity 11 to 12 Dec 2026 · 9 commits',
    role: 'solo',
    roleLine: 'Solo project. All 9 commits are from my accounts.',
    visual: 'shots',
    shots: [
      { file: 'outreach-queue.png', alt: 'The review queue in Outreach Studio (shown under its product name, Reachwise): four template email drafts waiting for review, and one opened with its recipient, subject, body and an automated “Safety pass” result.' },
    ],
    simple: {
      problem: 'Cold outreach tools make it easy to send many messages and hard to keep them honest, polite and lawful. Mistakes are sent before anyone reads them.',
      does: 'Outreach Studio (the product is named Reachwise) scores leads against a target audience, drafts personalised messages, runs a safety check on each one, and sends nothing until a person approves it. Follow-ups, unsubscribes and daily limits are enforced on the server.',
    },
    note: 'Screenshot of the app running locally in its dev mode on 21 December 2026 with fictional leads. The drafts are the labelled “Template draft” fallback, not AI output.',
    links: [
      { label: 'Open the live app', href: 'https://outreach-studio-nine.vercel.app' },
      { label: 'Source on GitHub', href: 'https://github.com/suprithdotenv/outreach-studio' },
    ],
    deep: {
      kicker: 'Express · Supabase · Row Level Security',
      motivation:
        'To build a full application where the interesting work is the guardrails rather than the generation: every message is checked, approved by a person, and blocked if it breaks a rule, with those rules enforced on the server so the interface cannot bypass them.',
      flowTitle: 'Follow one email',
      flow: [
        { id: 'leads', label: 'Leads', sub: 'manual or CSV import', detail: 'Leads come from manual entry or a CSV import with a preview step, column mapping and de-duplication by lower-cased email, up to 2,000 rows. There is no scraping or enrichment source.' },
        { id: 'score', label: 'ICP score', sub: 'deterministic, 0 to 100', detail: 'Keyword overlap between the target audience and the lead, weighted job title 40, industry 25, location 20 and company type 15. At 60 or more a lead is suggested as qualified and under 30 as unqualified. It is rule-based, not machine learning.' },
        { id: 'draft', label: 'Draft', sub: 'Claude · Groq · template', detail: 'A message is drafted with Claude if an API key is set, otherwise Groq, otherwise a fixed template that is labelled “Template (not AI)”.' },
        { id: 'safety', label: 'Safety check', sub: 'rules, then optional LLM review', detail: 'Eight rule categories (abusive language, threats, discrimination, harassment, manipulation, misleading claims, unsupported personal claims, unprofessional tone) are matched first. An LLM review is added when a key is set. A FAIL cannot be approved or sent.' },
        { id: 'approve', label: 'Human approval', sub: 'review queue', detail: 'A person edits, approves or rejects each draft in the review queue. Editing re-validates and resets approval to pending.' },
        { id: 'send', label: 'Guarded send', sub: 'Resend or mailto fallback', detail: 'Before any send the server re-checks approval and safety, the lead’s status, the suppression list, the daily limit, the send window, and the sender profile. Each email carries a physical address and one-click unsubscribe headers.' },
        { id: 'followup', label: 'Follow-ups', sub: 'daily cron', detail: 'A Vercel cron runs once a day, sends the next step of each due sequence only if that step is approved and still passes, and stops when a lead replies, unsubscribes or is marked do-not-contact.' },
      ],
      workflowTitle: 'From a CSV row to a sent email',
      workflow: [
        'Import a CSV. The preview shows the column mapping, duplicates and invalid rows before anything is created.',
        'Leads are scored against the campaign’s audience and a campaign with up to five steps is created.',
        'Drafts are generated, then validated by the safety rules (and an LLM reviewer if configured).',
        'A person reviews each draft in the queue. FAIL drafts cannot be approved until edited.',
        'On send, the server re-validates and applies the guards. Without an email provider key it returns a mailto link instead and records the send only when you confirm it.',
        'Replies, bounces and unsubscribes stop the sequence and add the address to the suppression list.',
      ],
      algorithms: [
        { k: 'ICP lead scoring', v: 'score = 100 × Σ(weight × token overlap) ÷ Σ(weights of fields the audience defines). Fields the audience leaves blank do not count against the lead.' },
        { k: 'Safety validation', v: 'Pattern rules with severities flag claims such as guarantees, urgency pressure, or implying a previous meeting that did not happen. The result is PASS or FAIL with the issue, severity and a suggested fix.' },
        { k: 'Send-window and daily-limit checks', v: 'Both are evaluated in the user’s own time zone using Intl.DateTimeFormat, including windows that cross midnight.' },
      ],
      decisions: [
        { k: 'Row Level Security with the user’s own token', v: 'The browser sends the user’s Supabase JWT, and the server forwards it to Supabase so RLS applies on every normal route.' },
        { k: 'A narrow trust boundary for the service-role key', v: 'The key that bypasses RLS is read in one file, imported only by the cron, unsubscribe and webhook routes. Each is gated by a secret or signature (a bearer secret, an HMAC-signed unsubscribe token, or a Svix signature) and scopes writes by user.' },
        { k: 'Safety enforced server-side', v: 'Approve and send re-validate the message, so a modified client cannot approve a FAIL.' },
        { k: 'No build step in the browser', v: 'The frontend is vanilla ES modules and CSS under a strict CSP with no inline scripts. All rendered data goes through an auto-escaping html tag, and a test forbids raw innerHTML elsewhere.' },
        { k: 'Honest fallbacks', v: 'With no email key it hands over a mailto link, and with no LLM key it labels drafts as templates. Nothing pretends to have sent or generated.' },
      ],
      challenges: [
        { k: 'Cron limits on a free plan', v: 'Vercel Hobby runs a cron once a day with short function limits, so a run processes a capped batch (100 enrolments, 20 seconds) and a campaign send window only works if the daily run falls inside it. The campaign editor warns about this.' },
        { k: 'Duplicate sends', v: 'A send that crashes mid-flight leaves the message as queued. It can be claimed again after 15 minutes or reset manually. If the provider had already delivered it, a duplicate is possible.' },
        { k: 'Testing without real services', v: 'Database behaviour is tested against an in-memory stand-in with mocked Resend. RLS policies and real provider payloads still need a manual smoke test on a live project.' },
      ],
      build: [
        { k: 'Backend', v: 'Express on Node, packaged as a Vercel serverless function, with Supabase (Postgres and Auth). Routes cover leads, campaigns, sequences, enrolments, messages, the review queue, analytics, suppressions, a public unsubscribe page and webhooks.' },
        { k: 'Frontend', v: 'A single-page app in vanilla JavaScript with a hash router: dashboard, leads, a kanban pipeline, campaigns, review queue, replies, analytics, settings and a Ctrl+K command palette.' },
        { k: 'Database', v: 'SQL schema and an idempotent migration with indexes, RLS policies, compliance triggers and grants.' },
        { k: 'Tests', v: '76 tests with Node’s built-in test runner and supertest. All passed when I ran them on 21 December 2026.' },
      ],
      stack: [
        { k: 'Express (Node)', v: 'API' },
        { k: 'Supabase', v: 'Postgres, Auth, RLS' },
        { k: 'Vanilla JS', v: 'no-build frontend' },
        { k: 'Resend', v: 'optional email sending' },
        { k: 'Anthropic · Groq', v: 'optional drafting' },
        { k: 'Vercel', v: 'hosting and cron' },
      ],
      status: {
        built: ['Lead import, scoring and a kanban pipeline', 'Multi-step email sequences with a daily cron', 'Rule-based safety checks with optional LLM review', 'Review queue with server-enforced approval', 'Unsubscribe, suppression, daily limits and send windows', 'Analytics and a command palette', 'Live deployment on Vercel'],
        partial: ['Inbound reply detection needs Resend inbound mail and DNS setup, otherwise replies are marked by hand'],
        planned: [],
      },
      limits: [
        'LinkedIn output is copy-ready drafts only. The app does not scrape or automate LinkedIn.',
        'Billing is not enabled, and the pricing shown on the landing page is presentational.',
        'Safety validation is heuristic and can miss problems or flag harmless text, so a person must review every message.',
        'Single-user accounts only, and the in-memory rate limit is best-effort across serverless instances.',
        'Deliverability and legal compliance (SPF, DKIM, DMARC, CAN-SPAM, GDPR) remain the sender’s responsibility.',
      ],
      learned: [
        'Where to put a security boundary: scoping a powerful key to three gated routes, and using RLS for everything else.',
        'Server-side enforcement beats interface checks. The UI helps, but the server is the thing that must refuse.',
        'Designing for the constraint of a serverless host (a once-a-day cron, short functions) rather than pretending it away.',
        'Writing the limitations down early. The README lists what is not covered, which also shows what to test next.',
      ],
      mine: 'Sole author. All 9 commits are from my accounts, covering the API, the database schema and migration, the frontend, the safety and sequencing logic, the tests and the Vercel deployment.',
    },
  },

];

/* Featured projects appear as folders, in this order. The rest appear under "More work". Order is editorial, not chronological. */
export const featuredIds: Project['id'][] = ['voyageiq', 'orbit', 'mallehaadi', 'retrieva', 'nexability', 'outreach-studio'];
export const moreIds: Project['id'][] = ['yapp', 'interview-room', 'astra-chronus'];
const byId = (id: Project['id']) => catalogue.find((p) => p.id === id)!;
export const featured: Project[] = featuredIds.map(byId);
export const more: Project[] = moreIds.map(byId);
/** Every project with a case study, featured first. Skills, dialogs and counts read from this one list. */
export const projects: Project[] = [...featured, ...more];
/** "01 / 06" for a featured project, "1 / 3" for more work. */
export const positionOf = (id: Project['id']) => {
  const f = featuredIds.indexOf(id);
  const pad = (n: number) => String(n).padStart(2, '0');
  return f >= 0 ? { n: pad(f + 1), of: pad(featuredIds.length), group: 'featured' as const } : { n: String(moreIds.indexOf(id) + 1), of: String(moreIds.length), group: 'more' as const };
};
export const roleLabel: Record<Role, string> = { solo: 'Solo project', team: 'Team project', contribution: 'Contribution' };

/** Shown in the About editor (facts.json). Counts are derived from the project data so they cannot drift. */
export const facts = [
  { n: '2nd', label: 'Year of study', sub: 'BMSIT&M, Bengaluru' },
  { n: String(projects.length), label: 'Projects documented here', sub: 'each page says what is solo, team work or a contribution' },
];

/* --------------------------------------------------------------- SKILLS
   Only technologies with evidence in Suprith's own repositories.
   Excluded after the audit: Redis, PyTorch, Linux, Nginx, Kafka (no usage found). */
export type Skill = { name: string; evidence: string; projects: Project['id'][] };
export type SkillGroup = { id: string; title: string; blurb: string; skills: Skill[] };

export const skillGroups: SkillGroup[] = [
  {
    id: 'languages', title: 'Languages', blurb: 'What the code is written in.',
    skills: [
      { name: 'Java', evidence: 'Yapp backend (59 Java classes) and VoyageIQ version 1', projects: ['yapp', 'voyageiq'] },
      { name: 'Python', evidence: 'FastAPI backends for NexAbility, Retrieva, VoyageIQ, ORBIT and MalleHaadi', projects: ['voyageiq', 'nexability', 'retrieva', 'orbit', 'mallehaadi'] },
      { name: 'JavaScript', evidence: 'React clients (Yapp, NexAbility) and the Express + vanilla JS app Outreach Studio', projects: ['yapp', 'nexability', 'outreach-studio'] },
      { name: 'TypeScript', evidence: 'VoyageIQ dashboard, Accessible Interview Room, ORBIT’s Next.js UI, MalleHaadi’s React app', projects: ['voyageiq', 'interview-room', 'orbit', 'mallehaadi'] },
      { name: 'SQL', evidence: 'PostgreSQL and pgvector queries, JPA and SQLAlchemy models, Supabase schema with RLS policies', projects: ['nexability', 'retrieva', 'yapp', 'orbit', 'mallehaadi', 'outreach-studio'] },
      { name: 'C++', evidence: 'Data-structure solutions in TUF-Solutions', projects: [] },
    ],
  },
  {
    id: 'backend', title: 'Backend engineering', blurb: 'APIs, auth and real-time.',
    skills: [
      { name: 'FastAPI', evidence: 'NexAbility, Retrieva, VoyageIQ, ORBIT, MalleHaadi and Order-Flow', projects: ['nexability', 'retrieva', 'voyageiq', 'orbit', 'mallehaadi'] },
      { name: 'Spring Boot', evidence: 'Yapp, VoyageIQ version 1', projects: ['yapp', 'voyageiq'] },
      { name: 'REST APIs', evidence: 'Every backend above exposes a documented REST surface', projects: ['voyageiq', 'nexability', 'retrieva', 'yapp', 'orbit', 'mallehaadi', 'outreach-studio'] },
      { name: 'WebSockets + STOMP', evidence: 'Yapp: JWT-checked STOMP over SockJS. MalleHaadi: live report and journey updates', projects: ['yapp', 'mallehaadi'] },
      { name: 'JWT authentication', evidence: 'Yapp (stateless sessions), NexAbility (access + refresh)', projects: ['yapp', 'nexability'] },
      { name: 'Argon2 + OAuth + OTP', evidence: 'NexAbility sign-in: Argon2 hashing, Google OAuth, email OTP', projects: ['nexability'] },
      { name: 'Spring Security', evidence: 'Yapp: two ordered security filter chains', projects: ['yapp'] },
      { name: 'Express (Node.js)', evidence: 'Outreach Studio API: leads, sequences, a guarded send pipeline, webhooks and a cron endpoint', projects: ['outreach-studio'] },
    ],
  },
  {
    id: 'data', title: 'Databases & data', blurb: 'Where state lives.',
    skills: [
      { name: 'PostgreSQL', evidence: 'NexAbility (Neon), Retrieva, MalleHaadi (PostGIS), Outreach Studio (Supabase)', projects: ['nexability', 'retrieva', 'mallehaadi', 'outreach-studio'] },
      { name: 'pgvector', evidence: 'Vector similarity in NexAbility and Retrieva', projects: ['nexability', 'retrieva'] },
      { name: 'SQLAlchemy', evidence: 'NexAbility, Retrieva, Order-Flow', projects: ['nexability', 'retrieva'] },
      { name: 'Alembic', evidence: 'Migrations in NexAbility, ORBIT and Order-Flow', projects: ['nexability', 'orbit'] },
      { name: 'JPA', evidence: 'Yapp entities and repositories', projects: ['yapp'] },
      { name: 'Object storage', evidence: 'Supabase (NexAbility), Cloudinary (Yapp)', projects: ['nexability', 'yapp'] },
      { name: 'PostGIS', evidence: 'MalleHaadi: spatial queries, OSM import and vector tiles', projects: ['mallehaadi'] },
      { name: 'Supabase (Auth + RLS)', evidence: 'Outreach Studio: per-user Row Level Security with the user’s own JWT', projects: ['outreach-studio'] },
    ],
  },
  {
    id: 'systems', title: 'Systems & infrastructure', blurb: 'Shipping and keeping it working.',
    skills: [
      { name: 'Git + GitHub', evidence: 'All repositories, with pull-request review', projects: [] },
      { name: 'Docker', evidence: 'Dockerfiles in Yapp, ORBIT and the Accessible Interview Room; Docker Compose in MalleHaadi', projects: ['yapp', 'interview-room', 'orbit', 'mallehaadi'] },
      { name: 'GitHub Actions', evidence: 'Backend CI in NexAbility and the Interview Room', projects: ['nexability', 'interview-room'] },
      { name: 'pytest', evidence: 'Test suites in VoyageIQ, NexAbility, ORBIT, MalleHaadi, Order-Flow and Astra Chronus', projects: ['voyageiq', 'nexability', 'astra-chronus', 'orbit', 'mallehaadi'] },
      { name: 'Vercel + Render', evidence: 'Yapp, AR/VR Hub and Outreach Studio on Vercel; Interview Room on Render', projects: ['yapp', 'interview-room', 'outreach-studio'] },
      { name: 'Kubernetes + Prometheus + Loki + Jaeger', evidence: 'ORBIT: kind cluster, observability manifests, a read-only proxy and least-privilege RBAC', projects: ['orbit'] },
      { name: 'Playwright', evidence: 'End-to-end suites in ORBIT and MalleHaadi', projects: ['orbit', 'mallehaadi'] },
      { name: 'Node test runner', evidence: 'Outreach Studio: 76 tests with node:test and supertest', projects: ['outreach-studio'] },
    ],
  },
  {
    id: 'intelligent', title: 'Algorithms & intelligent systems', blurb: 'Search, geometry, estimation and retrieval.',
    skills: [
      { name: 'Dijkstra / A*', evidence: 'VoyageIQ routing on a global ocean graph', projects: ['voyageiq'] },
      { name: 'Computational geometry', evidence: 'Shapely + STRtree validation against 42,029 polygons', projects: ['voyageiq'] },
      { name: 'Kalman filtering', evidence: 'IMM-EKF prediction baseline in ASTRA’s research pipeline', projects: ['astra-chronus'] },
      { name: 'RAG', evidence: 'Retrieva: retrieve, rerank, answer, verify', projects: ['retrieva'] },
      { name: 'OCR', evidence: 'Retrieva: Tesseract fallback for scanned pages', projects: ['retrieva'] },
      { name: 'Semantic search', evidence: 'MiniLM and E5 embeddings in Retrieva and NexAbility', projects: ['retrieva', 'nexability'] },
      { name: 'Cross-encoder reranking', evidence: 'Retrieva’s second-stage reranker', projects: ['retrieva'] },
      { name: 'NumPy', evidence: 'VoyageIQ data code', projects: ['voyageiq'] },
      { name: 'MAD + EWMA anomaly detection', evidence: 'ORBIT: robust z-scores, trend confirmation and traffic-floor guards', projects: ['orbit'] },
      { name: 'LLM integration', evidence: 'Gemini in ORBIT, Claude and Groq in Outreach Studio, an optional vision model in MalleHaadi, always behind a check or a human', projects: ['orbit', 'outreach-studio', 'mallehaadi'] },
      { name: 'Geospatial routing', evidence: 'VoyageIQ’s ocean graph and MalleHaadi’s GraphHopper walking routes', projects: ['voyageiq', 'mallehaadi'] },
    ],
  },
  {
    id: 'frontend', title: 'Frontend & interaction', blurb: 'What people actually touch.',
    skills: [
      { name: 'React', evidence: 'Several frontends, including NexAbility, Yapp, ORBIT’s Next.js UI, MalleHaadi and the VoyageIQ dashboard', projects: ['nexability', 'yapp', 'voyageiq', 'interview-room', 'orbit', 'mallehaadi'] },
      { name: 'Tailwind CSS', evidence: 'Interview Room, VoyageIQ dashboard, MalleHaadi, ORBIT', projects: ['voyageiq', 'interview-room', 'mallehaadi', 'orbit'] },
      { name: 'Three.js / R3F', evidence: 'AR/VR Hub 3D site; the Interview Room’s signing avatar', projects: ['interview-room'] },
      { name: 'GSAP + Framer Motion', evidence: 'MalleHaadi’s frontend; GSAP runs this portfolio', projects: ['mallehaadi'] },
      { name: 'WebRTC + Web Speech', evidence: 'Accessible Interview Room: live captions and call', projects: ['interview-room'] },
      { name: 'Leaflet', evidence: 'VoyageIQ map dashboard', projects: ['voyageiq'] },
      { name: 'Astro + Vite', evidence: 'Vite in the React apps; Astro builds this site', projects: [] },
      { name: 'Next.js', evidence: 'ORBIT web UI (Next.js 16, React 19)', projects: ['orbit'] },
      { name: 'MapLibre GL', evidence: 'MalleHaadi map, 3D view and vector tiles', projects: ['mallehaadi'] },
      { name: 'Vanilla JS (no build step)', evidence: 'Outreach Studio SPA with a hash router and a strict CSP', projects: ['outreach-studio'] },
    ],
  },
];

/* ------------------------------------------------------------- ARCHIVE */
export const archive = [
  { name: 'AR/VR Hub website', what: 'Interactive 3D site for the BMSIT&M AR/VR Hub, with a 3D event timeline.', tag: 'React Three Fiber', href: 'https://arvr-hub-website.vercel.app', repo: 'https://github.com/suprithdotenv/arvr-hub-website' },
  { name: 'Order-Flow', what: 'Food-ordering backend with FastAPI, SQLAlchemy and Alembic migrations. One commit so far.', tag: 'In progress', repo: 'https://github.com/suprithdotenv/Order-Flow' },
  { name: 'DSA practice', what: 'Data-structure and algorithm solutions in C++ and Python, auto-synced from TUF+.', tag: 'Ongoing', repo: 'https://github.com/suprithdotenv/TUF-Solutions' },
];

/* --------------------------------------------------------- INVOLVEMENT */
type Involvement = { title: string; org: string; body: string; meta: [string, string]; href?: string; open?: Project['id'] };
export const involvement: Involvement[] = [
  {
    title: 'Selected among the top 5 teams, college level',
    org: 'NexAbility',
    body: 'One of the five teams chosen to represent BMSIT&M.',
    meta: ['Recognition', '2026'],
    open: 'nexability',
  },
  {
    title: 'ASTRA, BMSIT&M',
    org: 'Technical team',
    body: 'Armed Squad for Tactical Readiness and Awareness: a student-led defence-technology club building hands-on prototypes, with an eye on the ethics of military technology. I contribute to the Chronus work.',
    meta: ['Club', 'Est. Sep 2025'],
    href: 'https://github.com/ASTRA-BMSIT',
  },
  {
    title: 'Coding Club, BMSIT&M',
    org: 'Technical team',
    body: 'The campus programming community since 2019: hackathons, tech talks, competitive programming and weekly CodeMastery sessions.',
    meta: ['Club', 'Est. 2019'],
    href: 'https://bmsitcodingclub.space/',
  },
];

/** Technologies used across the featured projects, grouped by what they are. Every item appears in a project's stack. */
export const tickerGroups: { label: string; items: string[] }[] = [
  { label: 'Languages', items: ['Java', 'Python', 'TypeScript', 'JavaScript'] },
  { label: 'Backend and data', items: ['FastAPI', 'Spring Boot', 'Express', 'PostgreSQL', 'PostGIS', 'Supabase', 'WebSockets', 'Docker'] },
  { label: 'Frontend', items: ['React', 'Next.js', 'MapLibre', 'Three.js'] },
  { label: 'Methods', items: ['Dijkstra', 'RAG', 'Anomaly detection', 'Kalman filters'] },
];
