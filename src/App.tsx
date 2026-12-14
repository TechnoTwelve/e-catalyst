import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  Clock,
  Download,
  Eye,
  Mail,
  Menu,
  Search,
  Send,
  Sparkles,
  X,
  AlertCircle,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import { getFirestore, collection, addDoc, serverTimestamp } from 'firebase/firestore';

// ============================================================================
// FIREBASE & WEB3FORMS CONFIGURATION (eCatalyst Production: ecatalyst-88fb8)
// ============================================================================
const firebaseConfig = {
  apiKey: 'AIzaSyAeqm9PDUq8-_KhN6yEuci_2chbl2VNuJ4',
  authDomain: 'ecatalyst-88fb8.firebaseapp.com',
  projectId: 'ecatalyst-88fb8',
  storageBucket: 'ecatalyst-88fb8.firebasestorage.app',
  messagingSenderId: '779501133517',
  appId: '1:779501133517:web:1a79d8333d2630d7a21384',
  measurementId: 'G-X151C2MJBR'
};

// Web3Forms public access key delivering enquiries to tareka357a@gmail.com
const WEB3FORMS_ACCESS_KEY = '106bc965-c278-44dc-a850-97df4531b5f3';

const isFirebaseConfigured = Boolean(
    firebaseConfig.apiKey &&
    !firebaseConfig.apiKey.includes('YOUR_FIREBASE') &&
    firebaseConfig.projectId &&
    !firebaseConfig.projectId.includes('YOUR_PROJECT')
);

let db: ReturnType<typeof getFirestore> | null = null;
if (isFirebaseConfigured) {
  try {
    const firebaseApp = initializeApp(firebaseConfig);
    db = getFirestore(firebaseApp);
    // Safely initialise Google Analytics only when supported by the browser environment
    isSupported()
        .then((supported) => {
          if (supported) {
            getAnalytics(firebaseApp);
          }
        })
        .catch(() => {
          // Ignore analytics block by browser privacy extensions
        });
  } catch (err) {
    console.warn('Firebase initialisation fell back to local preview mode:', err);
  }
}

// ============================================================================
// ERROR BOUNDARY (Prevents blank white screens on unexpected runtime errors)
// ============================================================================
class AppErrorBoundary extends React.Component<
    { children: React.ReactNode },
    { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application render error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
          <div className="min-h-screen flex items-center justify-center bg-[#F4F9FF] p-6 text-center">
            <div className="max-w-md bg-white rounded-3xl border border-[#BFDBFE] p-8 shadow-md space-y-4">
              <h1 className="text-xl font-bold text-[#0F172A]">eCatalyst Tuition</h1>
              <p className="text-sm text-[#334155]">
                Something interrupted the page display. Please refresh to reload the site.
              </p>
              <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="px-6 py-2.5 rounded-full bg-[#1D4ED8] text-white text-sm font-bold hover:bg-[#1E40AF]"
              >
                Reload Page
              </button>
            </div>
          </div>
      );
    }
    return this.props.children;
  }
}

// ============================================================================
// TYPESCRIPT INTERFACES
// ============================================================================
type QualificationLevel = 'GCSE' | 'A-Level';
type ExamBoard = 'AQA' | 'Edexcel' | 'OCR' | 'WJEC' | 'CCEA';
type SubjectName =
    | 'Chemistry'
    | 'Biology'
    | 'Physics'
    | 'Combined Science'
    | 'Mathematics'
    | 'Further Maths';

interface SyllabusEntry {
  specs: Record<ExamBoard, string>;
  focus: string;
}

interface StudyResource {
  id: string;
  category: 'Science' | 'Maths' | 'Exam Prep';
  level: string;
  title: string;
  summary: string;
  boards: ExamBoard[];
  keyPoints: string[];
  examTip: string;
}

interface ToastItem {
  id: string;
  message: string;
  variant: 'blue' | 'coral';
}

interface SubmittedEnquiry {
  id: string;
  name: string;
  email: string;
  phone: string;
  level: string;
  summaryPairs: string;
  message: string;
}

// ============================================================================
// SYLLABUS & EXAM BOARD DATA
// ============================================================================
const SYLLABUS_DATABASE: Record<QualificationLevel, Record<SubjectName, SyllabusEntry>> = {
  GCSE: {
    Chemistry: {
      specs: { AQA: 'Spec 8462', Edexcel: 'Spec 1CH0', OCR: 'Spec J248 / J258', WJEC: 'GCSE Chem', CCEA: 'GCSE Chem' },
      focus: 'Quantitative chemistry moles calculations, electrolysis, organic reactions, and 6-mark required practical evaluations.'
    },
    Biology: {
      specs: { AQA: 'Spec 8461', Edexcel: 'Spec 1BI0', OCR: 'Spec J247 / J257', WJEC: 'GCSE Bio', CCEA: 'GCSE Bio' },
      focus: 'Cell transport, enzyme practicals, homeostasis, genetics, and high-scoring data-analysis exam responses.'
    },
    Physics: {
      specs: { AQA: 'Spec 8463', Edexcel: 'Spec 1PH0', OCR: 'Spec J249 / J259', WJEC: 'GCSE Phys', CCEA: 'GCSE Phys' },
      focus: 'Multi-step energy & electricity equations, forces & motion graphs, waves, and unit conversion accuracy.'
    },
    'Combined Science': {
      specs: { AQA: 'Trilogy 8464', Edexcel: 'Spec 1SC0', OCR: 'Spec J250 / J260', WJEC: 'Double Award', CCEA: 'Double Award' },
      focus: 'Balanced Biology, Chemistry & Physics revision targeting Paper 1 & Paper 2 high-yield required practicals.'
    },
    Mathematics: {
      specs: { AQA: 'Spec 8300', Edexcel: 'Spec 1MA1', OCR: 'Spec J560', WJEC: 'GCSE Maths', CCEA: 'GCSE Maths' },
      focus: 'Algebraic problem-solving, trigonometry, vectors, ratio reasoning, and Grade 7–9 multi-step exam questions.'
    },
    'Further Maths': {
      specs: { AQA: 'Level 2 8365', Edexcel: 'IGCSE 4PM1', OCR: 'FSMQ 6993', WJEC: 'Add. Maths', CCEA: 'Further Maths' },
      focus: 'Matrices, introductory calculus, trigonometric identities, and bridging the jump to A-Level Mathematics.'
    }
  },
  'A-Level': {
    Chemistry: {
      specs: { AQA: 'Spec 7405', Edexcel: 'Spec 9CH0', OCR: 'Spec H432 / H433', WJEC: 'A-Level Chem', CCEA: 'A2 Chem' },
      focus: 'Organic synthesis pathways, NMR/IR spectroscopy, Born-Haber cycles, equilibria (Kp/Kc), and transition metals.'
    },
    Biology: {
      specs: { AQA: 'Spec 7402', Edexcel: 'Spec 9BN0 / 9BI0', OCR: 'Spec H420 / H422', WJEC: 'A-Level Bio', CCEA: 'A2 Bio' },
      focus: 'Respiration & photosynthesis biochemistry, gene expression, statistical tests (Chi-squared, t-test), and synoptic essays.'
    },
    Physics: {
      specs: { AQA: 'Spec 7408', Edexcel: 'Spec 9PH0', OCR: 'Spec H556 / H557', WJEC: 'A-Level Phys', CCEA: 'A2 Phys' },
      focus: 'Electric, gravitational & magnetic fields, quantum phenomena, circular motion, and practical uncertainty analysis.'
    },
    'Combined Science': {
      specs: { AQA: 'Applied Sci', Edexcel: 'BTEC / Sci', OCR: 'Cambridge Tech', WJEC: 'Applied Sci', CCEA: 'Applied Sci' },
      focus: 'Core laboratory investigations, applied physical & biological principles, and structured exam unit preparation.'
    },
    Mathematics: {
      specs: { AQA: 'Spec 7357', Edexcel: 'Spec 9MA0', OCR: 'Spec H240 / H640', WJEC: 'A-Level Maths', CCEA: 'A2 Maths' },
      focus: 'Pure differentiation & integration, proof, trigonometric modelling, mechanics kinematics, and large data set statistics.'
    },
    'Further Maths': {
      specs: { AQA: 'Spec 7367', Edexcel: 'Spec 9FM0', OCR: 'Spec H245 / H645', WJEC: 'Further Maths', CCEA: 'Further Maths' },
      focus: 'Complex numbers, Argand diagrams, differential equations, Maclaurin series, and further mechanics/decision modules.'
    }
  }
};

const SUBJECT_LIST: SubjectName[] = ['Chemistry', 'Biology', 'Physics', 'Combined Science', 'Mathematics', 'Further Maths'];
const EXAM_BOARD_LIST: ExamBoard[] = ['AQA', 'Edexcel', 'OCR', 'WJEC', 'CCEA'];

const EXAM_BOARDS_INFO = [
  {
    badge: 'AQA',
    accent: 'blue' as const,
    title: 'AQA GCSE & A-Level',
    description: 'Full coverage of Trilogy Combined Science (8464), Triple Sciences (8461–8463), GCSE Maths (8300), and A-Level Sciences & Maths (7402, 7405, 7408, 7357).'
  },
  {
    badge: 'Edexcel',
    accent: 'coral' as const,
    title: 'Pearson Edexcel',
    description: 'Targeted support for Edexcel GCSE Maths (1MA1) Higher & Foundation, GCSE Sciences, and A-Level Maths (9MA0), Further Maths (9FM0), and Salters/Concept Sciences.'
  },
  {
    badge: 'OCR',
    accent: 'blue' as const,
    title: 'OCR A & OCR B',
    description: 'Specialist coaching for OCR Gateway & Twenty First Century GCSEs, plus A-Level Biology A (H420), Chemistry A (H432), Physics A (H556), and MEI Maths.'
  },
  {
    badge: 'WJEC Eduqas',
    accent: 'coral' as const,
    title: 'WJEC & Eduqas',
    description: 'Structured preparation for Wales & England WJEC/Eduqas GCSE Double & Triple Award Sciences, GCSE Mathematics-Numeracy, and A-Level STEM specifications.'
  },
  {
    badge: 'CCEA',
    accent: 'blue' as const,
    title: 'CCEA Northern Ireland',
    description: 'Unit-by-unit modular exam preparation for CCEA GCSE Double & Single Award Science, GCSE Maths, and CCEA AS/A2 Biology, Chemistry, Physics & Maths.'
  }
];

const STUDY_RESOURCES: StudyResource[] = [
  {
    id: 'gcse-chem-moles',
    category: 'Science',
    level: 'GCSE • AQA / Edexcel / OCR / WJEC / CCEA',
    title: 'GCSE Quantitative Chemistry & Moles Formula Sheet',
    summary: 'Step-by-step calculation triangles for relative formula mass, concentration, gas volumes, and percentage yield.',
    boards: ['AQA', 'Edexcel', 'OCR', 'WJEC', 'CCEA'],
    keyPoints: [
      'Moles = Mass (g) / Mr — always convert mg to g before dividing.',
      'Concentration (mol/dm³) = Moles / Volume (dm³) — divide cm³ by 1,000.',
      'At room temperature & pressure (RTP), 1 mole of any gas occupies 24 dm³.',
      'Percentage Yield = (Actual Yield / Theoretical Maximum Yield) × 100.'
    ],
    examTip: 'Always show intermediate unrounded values to 4 significant figures and round only on your final answer line.'
  },
  {
    id: 'alevel-organic-map',
    category: 'Science',
    level: 'A-Level • AQA / OCR A / Edexcel / WJEC',
    title: 'A-Level Organic Synthesis & Reagents Reaction Map',
    summary: 'Complete pathway summary linking alkanes, haloalkanes, alcohols, aldehydes, ketones, carboxylic acids, and esters.',
    boards: ['AQA', 'Edexcel', 'OCR', 'WJEC'],
    keyPoints: [
      'Primary alcohol + acidified K₂Cr₂O₇ (distil) → Aldehyde; (reflux) → Carboxylic acid.',
      'Haloalkane + aqueous NaOH (warm) → Alcohol via nucleophilic substitution.',
      'Alkene + HBr (room temp) → Bromoalkane via electrophilic addition (Markovnikov rule).',
      'Acyl chloride + Alcohol → Ester + HCl (rapid, room temperature, no catalyst needed).'
    ],
    examTip: 'State both the reagent AND the reaction condition (e.g. "reflux", "ethanolic", "UV light") to earn full synthesis marks.'
  },
  {
    id: 'gcse-physics-equations',
    category: 'Science',
    level: 'GCSE • All UK Exam Boards',
    title: 'GCSE Physics Required Equations & SI Unit Checklist',
    summary: 'Every mechanics, energy, electricity, and wave formula paired with standard SI units and rearrangement tips.',
    boards: ['AQA', 'Edexcel', 'OCR', 'WJEC', 'CCEA'],
    keyPoints: [
      'Kinetic Energy: Ek = 0.5 × m × v² (mass in kg, speed in m/s).',
      'Electrical Power: P = I × V and P = I² × R (current in A, resistance in Ω).',
      'Wave Speed: v = f × λ (frequency in Hz, wavelength in metres).',
      'Efficiency = Useful Output Energy Transfer / Total Input Energy Transfer.'
    ],
    examTip: 'Write down the bare formula first, substitute the numbers before rearranging, and check for kJ, cm, or minutes.'
  },
  {
    id: 'gcse-maths-algebra',
    category: 'Maths',
    level: 'GCSE Higher • Edexcel / AQA / OCR / WJEC',
    title: 'GCSE Higher Maths: Quadratics, Surds & Circle Theorems',
    summary: 'High-frequency Grade 7–9 algebra and geometry methods with clear worked exam templates.',
    boards: ['AQA', 'Edexcel', 'OCR', 'WJEC', 'CCEA'],
    keyPoints: [
      'Completing the square: x² + bx + c = (x + b/2)² − (b/2)² + c reveals the turning point (−b/2, q).',
      'Rationalising denominators: multiply top and bottom by (a − √b) for expressions of the form 1/(a + √b).',
      'Circle Theorem: Angle at the centre is twice the angle at the circumference subtended by the same arc.',
      'Alternate Segment Theorem: Angle between tangent and chord equals angle in the alternate segment.'
    ],
    examTip: 'In geometry proof questions, quote the exact wording of each circle theorem on a separate line for each step.'
  },
  {
    id: 'alevel-calculus-guide',
    category: 'Maths',
    level: 'A-Level Pure • Edexcel / AQA / OCR MEI',
    title: 'A-Level Pure Maths: Differentiation & Integration Toolkit',
    summary: 'Chain, product, and quotient rules alongside standard trigonometric and exponential integrals.',
    boards: ['AQA', 'Edexcel', 'OCR', 'WJEC', 'CCEA'],
    keyPoints: [
      'Product Rule: d/dx [u·v] = u(dv/dx) + v(du/dx) — factorise common powers immediately after differentiating.',
      'Chain Rule for ln[f(x)]: derivative is f′(x) / f(x) — look for this pattern in reverse when integrating fractions.',
      'Integration by Parts: ∫ u (dv/dx) dx = uv − ∫ v (du/dx) dx (choose u using LIATE priority).',
      'Definite Integrals: never forget + c for indefinite integrals, and check radians mode for all calculus trig!'
    ],
    examTip: 'Verify your calculator is switched to Radians (RAD) whenever differentiating or integrating sin, cos, or tan.'
  },
  {
    id: 'six-mark-technique',
    category: 'Exam Prep',
    level: 'GCSE & A-Level • All Exam Boards',
    title: '6-Mark Extended Response & Required Practical Blueprint',
    summary: 'How to structure Level 3 (5–6 mark) science answers using the IV / DV / CV and Cause-Effect-Link framework.',
    boards: ['AQA', 'Edexcel', 'OCR', 'WJEC', 'CCEA'],
    keyPoints: [
      'Practical Methods: Explicitly name the Independent Variable, Dependent Variable (with measuring instrument), and 2+ Control Variables.',
      'Repeat & Mean: Always state "repeat 3 times, discard anomalies, and calculate a mean".',
      'Evaluate Questions: Give balanced points for AND against, then write a clear justified conclusion.',
      'Compare Questions: Use comparative words ("whereas", "higher than", "both") in every single sentence.'
    ],
    examTip: 'Bullet points with bold subheadings are completely allowed by UK examiners and prevent you from missing marking points.'
  }
];

const FAQ_ITEMS = [
  {
    id: 'faq-1',
    question: 'Which UK exam boards do you cover for GCSE and A-Level?',
    answer: 'We support all major UK exam boards: AQA, Pearson Edexcel, OCR (OCR A, OCR B, Gateway & Twenty First Century), WJEC Eduqas, and CCEA. Every lesson plan, worksheet, and mock walkthrough is matched to your student’s exact specification code.'
  },
  {
    id: 'faq-2',
    question: 'Can a student study different exam boards for different subjects?',
    answer: 'Yes! Many schools mix exam boards—for example, AQA for Sciences and Edexcel for Mathematics. You can select each subject with its own individual exam board in our Tuition Plan Builder and Enquiry Form.'
  },
  {
    id: 'faq-3',
    question: 'How are 1-to-1 and small group tuition sessions structured?',
    answer: 'Each 60-minute online session combines clear visual concept teaching, live worked examples on an interactive whiteboard, and timed past-paper questions so students learn exactly how examiners award marks. Small groups are capped at 4–6 students from the same year group and exam board.'
  },
  {
    id: 'faq-4',
    question: 'Can we start with a free consultation before booking lessons?',
    answer: 'Yes! Every family begins with a free, no-obligation 15-minute consultation to review recent mock results, target grades, exam board requirements, and preferred weekly lesson slots.'
  }
];

// ============================================================================
// CUSTOM INLINE SVG BRAND EMBLEM
// ============================================================================
function BrandEmblem({ className = 'w-11 h-11' }: { className?: string }) {
  return (
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true" className={className}>
        <g strokeWidth="6.5" strokeLinecap="round">
          <path d="M60 12 C76 12, 86 33.5, 86 60 C86 86.5, 76 108, 60 108" stroke="#1D4ED8" />
          <path d="M60 108 C44 108, 34 86.5, 34 60 C34 33.5, 44 12, 60 12" stroke="#E11D48" />
          <g transform="rotate(60 60 60)">
            <path d="M60 12 C76 12, 86 33.5, 86 60 C86 86.5, 76 108, 60 108" stroke="#E11D48" />
            <path d="M60 108 C44 108, 34 86.5, 34 60 C34 33.5, 44 12, 60 12" stroke="#1D4ED8" />
          </g>
          <g transform="rotate(-60 60 60)">
            <path d="M60 12 C76 12, 86 33.5, 86 60 C86 86.5, 76 108, 60 108" stroke="#1D4ED8" />
            <path d="M60 108 C44 108, 34 86.5, 34 60 C34 33.5, 44 12, 60 12" stroke="#E11D48" />
          </g>
        </g>
        <circle cx="60" cy="60" r="19" fill="#FFFFFF" />
        <path
            d="M51 60.5 H69 C69 54.5 65 50.5 60 50.5 C54.5 50.5 50.5 54.8 50.5 60.2 C50.5 65.8 54.6 69.8 60.4 69.8 C64.2 69.8 66.8 68.3 68.3 66.2"
            stroke="#1D4ED8"
            strokeWidth="6.2"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
        <path d="M96 22 L98 27 L103 29 L98 31 L96 36 L94 31 L89 29 L94 27 Z" fill="#F59E0B" />
        <path d="M21 56 L22.8 60.5 L27.3 62.3 L22.8 64.1 L21 68.6 L19.2 64.1 L14.7 62.3 L19.2 60.5 Z" fill="#E11D48" />
        <path d="M92 90 L93.5 93.8 L97.3 95.3 L93.5 96.8 L92 100.6 L90.5 96.8 L86.7 95.3 L90.5 93.8 Z" fill="#F59E0B" />
        <circle cx="33" cy="24" r="3" fill="#E11D48" />
        <circle cx="101" cy="64" r="2.8" fill="#1D4ED8" />
        <circle cx="33" cy="95" r="2.8" fill="#F59E0B" />
      </svg>
  );
}

// ============================================================================
// MAIN SINGLE-PAGE APPLICATION COMPONENT
// ============================================================================
function ECatalystApp() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Interactive Tuition Plan Matcher State
  const [matcherLevel, setMatcherLevel] = useState<QualificationLevel>('GCSE');
  const [matcherSubjectBoards, setMatcherSubjectBoards] = useState<Partial<Record<SubjectName, ExamBoard>>>({
    Chemistry: 'AQA'
  });

  // Revision Resources Filter & Search State
  const [resourceFilter, setResourceFilter] = useState<string>('All');
  const [resourceSearch, setResourceSearch] = useState<string>('');
  const [previewResource, setPreviewResource] = useState<StudyResource | null>(null);

  // FAQ Accordion State
  const [openFaqId, setOpenFaqId] = useState<string | null>('faq-1');

  // Enquiry Form State
  const [formData, setFormData] = useState<{
    name: string;
    email: string;
    phone: string;
    level: string;
    subjectBoards: Partial<Record<SubjectName, string>>;
    message: string;
  }>({
    name: '',
    email: '',
    phone: '',
    level: 'GCSE (Years 10–11)',
    subjectBoards: { Chemistry: 'AQA' },
    message: ''
  });
  const [formErrors, setFormErrors] = useState<{ name?: string; email?: string; message?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittedEnquiry, setSubmittedEnquiry] = useState<SubmittedEnquiry | null>(null);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const enquiryCardRef = useRef<HTMLDivElement | null>(null);
  const modalCloseBtnRef = useRef<HTMLButtonElement | null>(null);
  const eventCounterRef = useRef<number>(0);

  // Non-blocking accessible toast notification helper
  const triggerToast = (message: string, variant: 'blue' | 'coral' = 'blue') => {
    eventCounterRef.current += 1;
    const id = `toast-${eventCounterRef.current}`;
    setToasts((prev) => [...prev, { id, message, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  };

  // Smooth section navigation helper that centers the enquiry card cleanly in the viewport
  const navigateToSection = (sectionId: string, centerCard = false) => {
    setMobileMenuOpen(false);
    const target = centerCard && enquiryCardRef.current ? enquiryCardRef.current : document.getElementById(sectionId);
    if (!target) return;

    const headerOffset = 80;
    const rect = target.getBoundingClientRect();
    const absoluteTop = window.scrollY + rect.top;

    if (centerCard && rect.height < window.innerHeight - headerOffset) {
      const centeredY = absoluteTop - headerOffset - (window.innerHeight - headerOffset - rect.height) / 2;
      window.scrollTo({ top: Math.max(0, centeredY), behavior: 'smooth' });
    } else {
      window.scrollTo({ top: Math.max(0, absoluteTop - headerOffset - 24), behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && previewResource) {
        setPreviewResource(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewResource]);

  // Inject SEO Document Title, Meta Description & JSON-LD Schema
  useEffect(() => {
    document.title = 'eCatalyst Tuition | GCSE & A-Level Science & Maths Tutoring (AQA, Edexcel, OCR, WJEC, CCEA)';

    const setMetaTag = (name: string, content: string, attr: 'name' | 'property' = 'name') => {
      let tag = document.querySelector(`meta[${attr}="${name}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attr, name);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', content);
    };

    setMetaTag(
        'description',
        'Simple, supportive 1-to-1 and small group GCSE & A-Level tutoring in Biology, Chemistry, Physics, Combined Science, and Maths across AQA, Edexcel, OCR, WJEC, and CCEA.'
    );
    setMetaTag('og:title', 'eCatalyst Tuition | GCSE & A-Level Tutoring Across All UK Exam Boards', 'property');
    setMetaTag(
        'og:description',
        'Tailored GCSE & A-Level Science and Maths tuition for AQA, Edexcel, OCR, WJEC, and CCEA, plus free printable revision guides.',
        'property'
    );
    setMetaTag('og:type', 'website', 'property');

    let scriptTag = document.getElementById('ecatalyst-jsonld') as HTMLScriptElement | null;
    if (!scriptTag) {
      scriptTag = document.createElement('script');
      scriptTag.id = 'ecatalyst-jsonld';
      scriptTag.type = 'application/ld+json';
      document.head.appendChild(scriptTag);
    }
    scriptTag.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'EducationalOrganization',
          name: 'eCatalyst Tuition',
          email: 'hello@ecatalysttuition.co.uk',
          description:
              'Personalised 1-to-1 and small group GCSE and A-Level tutoring in Biology, Chemistry, Physics, Combined Science, and Mathematics across AQA, Edexcel, OCR, WJEC Eduqas, and CCEA.',
          areaServed: { '@type': 'Country', name: 'United Kingdom' }
        },
        {
          '@type': 'FAQPage',
          mainEntity: FAQ_ITEMS.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: { '@type': 'Answer', text: item.answer }
          }))
        }
      ]
    });
  }, []);

  useEffect(() => {
    if (previewResource && modalCloseBtnRef.current) {
      modalCloseBtnRef.current.focus();
    }
  }, [previewResource]);

  const toggleMatcherSubject = (subjectName: SubjectName) => {
    setMatcherSubjectBoards((prev) => {
      const keys = Object.keys(prev) as SubjectName[];
      if (prev[subjectName]) {
        if (keys.length === 1) {
          triggerToast('At least one subject must remain selected.', 'coral');
          return prev;
        }
        const updated = { ...prev };
        delete updated[subjectName];
        return updated;
      }
      const defaultBoard: ExamBoard = (prev[keys[0]] as ExamBoard) || 'AQA';
      return { ...prev, [subjectName]: defaultBoard };
    });
  };

  const setMatcherBoardForSubject = (subjectName: SubjectName, board: ExamBoard) => {
    setMatcherSubjectBoards((prev) => ({
      ...prev,
      [subjectName]: board
    }));
  };

  const toggleFormSubject = (subjectName: SubjectName) => {
    setFormData((prev) => {
      const keys = Object.keys(prev.subjectBoards) as SubjectName[];
      if (prev.subjectBoards[subjectName]) {
        if (keys.length === 1) {
          triggerToast('Please keep at least one subject selected.', 'coral');
          return prev;
        }
        const updated = { ...prev.subjectBoards };
        delete updated[subjectName];
        return { ...prev, subjectBoards: updated };
      }
      const defaultBoard = prev.subjectBoards[keys[0]] || 'AQA';
      return {
        ...prev,
        subjectBoards: { ...prev.subjectBoards, [subjectName]: defaultBoard }
      };
    });
  };

  const setFormBoardForSubject = (subjectName: SubjectName, board: string) => {
    setFormData((prev) => ({
      ...prev,
      subjectBoards: {
        ...prev.subjectBoards,
        [subjectName]: board
      }
    }));
  };

  const activeSyllabusInfo = useMemo(() => {
    const levelCatalog = SYLLABUS_DATABASE[matcherLevel];
    const selectedSubjects = Object.keys(matcherSubjectBoards) as SubjectName[];
    const selectedEntries = selectedSubjects.map((sub) => {
      const board: ExamBoard = matcherSubjectBoards[sub] || 'AQA';
      const entry = levelCatalog[sub];
      return {
        subject: sub,
        board,
        specCode: entry.specs[board],
        focus: entry.focus
      };
    });

    const subjectWithBoardLabels = selectedEntries.map((item) => `${item.subject} (${item.board})`);
    const formattedList =
        subjectWithBoardLabels.length === 1
            ? subjectWithBoardLabels[0]
            : subjectWithBoardLabels.length === 2
                ? `${subjectWithBoardLabels[0]} & ${subjectWithBoardLabels[1]}`
                : `${subjectWithBoardLabels.slice(0, -1).join(', ')} & ${subjectWithBoardLabels[subjectWithBoardLabels.length - 1]}`;

    return {
      entries: selectedEntries,
      count: selectedSubjects.length,
      formattedList,
      planLabel: `${matcherLevel}: ${formattedList}`
    };
  }, [matcherLevel, matcherSubjectBoards]);

  // Transfer Matcher Selection into Enquiry Form & smoothly center the form card
  const handleApplyPlanToEnquiry = () => {
    const mappedLevel = matcherLevel === 'GCSE' ? 'GCSE (Years 10–11)' : 'A-Level (Years 12–13)';
    setFormData((prev) => ({
      ...prev,
      level: mappedLevel,
      subjectBoards: { ...matcherSubjectBoards },
      message: prev.message.trim()
          ? prev.message
          : `Hi eCatalyst Tuition, I would like to enquire about ${matcherLevel} ${activeSyllabusInfo.formattedList} tuition.`
    }));
    triggerToast(`Plan loaded into enquiry form: ${activeSyllabusInfo.planLabel}`, 'blue');

    requestAnimationFrame(() => {
      navigateToSection('contact', true);
      setTimeout(() => {
        nameInputRef.current?.focus({ preventScroll: true });
      }, 800);
    });
  };

  const filteredResources = useMemo(() => {
    const q = resourceSearch.trim().toLowerCase();
    return STUDY_RESOURCES.filter((item) => {
      const matchesCategory =
          resourceFilter === 'All' ||
          item.category === resourceFilter ||
          (resourceFilter === 'Study Skills' && item.category === 'Exam Prep');
      const matchesQuery =
          !q ||
          item.title.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.level.toLowerCase().includes(q) ||
          item.boards.some((b) => b.toLowerCase().includes(q));
      return matchesCategory && matchesQuery;
    });
  }, [resourceFilter, resourceSearch]);

  const handleDownloadGuide = (resource: StudyResource) => {
    const printableHtml = `<!DOCTYPE html>
<html lang="en-GB">
<head>
  <meta charset="UTF-8" />
  <title>${resource.title} | eCatalyst Tuition</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #0F172A; margin: 0; padding: 32px; background: #FFFFFF; }
    .header { background: #1D4ED8; color: #FFFFFF; padding: 24px 28px; border-radius: 14px; }
    .header h1 { margin: 0; font-size: 22px; }
    .header p { margin: 6px 0 0; font-size: 13px; color: #DBEAFE; }
    .meta { margin-top: 22px; color: #E11D48; font-weight: bold; font-size: 12px; letter-spacing: 0.05em; text-transform: uppercase; }
    h2 { margin: 8px 0 12px; font-size: 24px; color: #0F172A; }
    .summary { font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 24px; }
    .box { background: #F4F9FF; border: 1px solid #BFDBFE; border-radius: 12px; padding: 20px 24px; margin-bottom: 20px; }
    .box h3 { margin: 0 0 12px; color: #1D4ED8; font-size: 15px; }
    ul { margin: 0; padding-left: 20px; }
    li { margin-bottom: 10px; line-height: 1.5; font-size: 14px; }
    .tip { background: #FFF9F2; border-left: 4px solid #F59E0B; border-radius: 10px; padding: 16px 20px; }
    .tip strong { color: #92400E; display: block; margin-bottom: 4px; font-size: 14px; }
    .footer { margin-top: 32px; padding-top: 14px; border-top: 1px solid #E2E8F0; font-size: 12px; color: #64748B; }
  </style>
</head>
<body>
  <div class="header">
    <h1>eCatalyst Tuition</h1>
    <p>GCSE &amp; A-Level Revision Sheet &bull; AQA &bull; Edexcel &bull; OCR &bull; WJEC &bull; CCEA</p>
  </div>
  <div class="meta">${resource.category} &bull; ${resource.level}</div>
  <h2>${resource.title}</h2>
  <p class="summary">${resource.summary}</p>
  <div class="box">
    <h3>Key Syllabus Checkpoints &amp; Formulas</h3>
    <ul>${resource.keyPoints.map((pt) => `<li>${pt}</li>`).join('')}</ul>
  </div>
  <div class="tip">
    <strong>Examiner Top Tip:</strong>
    <span>${resource.examTip}</span>
  </div>
  <div class="footer">&copy; ${new Date().getFullYear()} eCatalyst Tuition &bull; Personalised 1-to-1 &amp; Small Group UK Tutoring</div>
</body>
</html>`;

    const blob = new Blob([printableHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${resource.id}-ecatalyst-revision-sheet.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    triggerToast(`Downloaded "${resource.title}" study sheet!`, 'blue');
  };

  // Prevent Firestore SDK offline/unprovisioned queues from hanging indefinitely
  const withTimeout = <T,>(promise: Promise<T>, ms = 6000): Promise<T> =>
      new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error('FIRESTORE_TIMEOUT'));
        }, ms);
        promise
            .then((val) => {
              clearTimeout(timer);
              resolve(val);
            })
            .catch((err) => {
              clearTimeout(timer);
              reject(err);
            });
      });

  const handleEnquirySubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errors: { name?: string; email?: string; message?: string } = {};
    if (!formData.name.trim()) {
      errors.name = 'Please enter your full name.';
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!formData.message.trim()) {
      errors.message = 'Please include a brief message about your tutoring goals.';
    }

    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      triggerToast('Please check the highlighted required fields.', 'coral');
      return;
    }

    setIsSubmitting(true);

    const summaryPairs = Object.entries(formData.subjectBoards)
        .map(([sub, board]) => `${sub} (${board})`)
        .join(', ');

    const payload = {
      name: formData.name.trim(),
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      level: formData.level,
      subjectBoards: formData.subjectBoards,
      summaryPairs,
      message: formData.message.trim(),
      status: 'new',
      source: 'ecatalyst-react-web'
    };

    try {
      // 1. Save enquiry record to Cloud Firestore
      if (db) {
        await withTimeout(
            addDoc(collection(db, 'enquiries'), {
              ...payload,
              createdAt: serverTimestamp()
            }),
            6000
        );
      }

      // 2. Send instant email notification via Web3Forms
      if (WEB3FORMS_ACCESS_KEY) {
        try {
          await withTimeout(
              fetch('https://api.web3forms.com/submit', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Accept: 'application/json'
                },
                body: JSON.stringify({
                  access_key: WEB3FORMS_ACCESS_KEY,
                  subject: `New eCatalyst Tuition Enquiry: ${payload.level} — ${payload.summaryPairs} (${payload.name})`,
                  from_name: 'eCatalyst Tuition Website',
                  name: payload.name,
                  email: payload.email,
                  replyto: payload.email,
                  'Phone Number': payload.phone || 'Not provided',
                  Level: payload.level,
                  'Subjects & Boards': payload.summaryPairs,
                  message: payload.message
                })
              }),
              8000
          );
        } catch (mailErr) {
          console.warn('Web3Forms email request could not complete:', mailErr);
        }
      }

      eventCounterRef.current += 1;
      setSubmittedEnquiry({
        id: `enq-${eventCounterRef.current}`,
        name: payload.name,
        email: payload.email,
        phone: payload.phone,
        level: payload.level,
        summaryPairs: payload.summaryPairs,
        message: payload.message
      });

      triggerToast('Enquiry sent! Our tutoring team will reply within 24 hours.', 'blue');
    } catch (err) {
      console.error('Enquiry submission error:', err);
      const isTimeout = err instanceof Error && err.message === 'FIRESTORE_TIMEOUT';
      triggerToast(
          isTimeout
              ? 'Connection timed out — please try again or email us directly.'
              : 'Could not send enquiry right now. Please try again or email us directly.',
          'coral'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetEnquiry = () => {
    setSubmittedEnquiry(null);
    setFormErrors({});
    setFormData((prev) => ({ ...prev, name: '', email: '', phone: '', message: '' }));
    setTimeout(() => nameInputRef.current?.focus({ preventScroll: true }), 50);
  };

  return (
      <div
          className="min-h-screen bg-white text-[#0F172A] antialiased selection:bg-[#1D4ED8]/15 selection:text-[#0F172A] overflow-x-hidden"
          style={{ fontFamily: "'Nunito Sans', sans-serif" }}
      >
        <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Nunito+Sans:ital,opsz,wght@0,6..12,400;0,6..12,600;0,6..12,700;1,6..12,400&family=Quicksand:wght@600;700&display=swap');
        .font-heading { font-family: 'Quicksand', sans-serif; }
        .hero-bright-gradient {
          background: linear-gradient(135deg, #EFF6FF 0%, #FFFFFF 48%, #FFF1F2 100%);
        }
        :focus-visible {
          outline: 3px solid #E11D48;
          outline-offset: 3px;
          border-radius: 0.5rem;
        }
      `}</style>

        <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-5 focus:py-3 focus:rounded-full focus:bg-[#1D4ED8] focus:text-white focus:font-bold focus:text-sm focus:shadow-lg"
        >
          Skip to main content
        </a>

        {/* Toast Region */}
        <div role="status" aria-live="polite" aria-atomic="true" className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none max-w-sm">
          {toasts.map((t) => (
              <div
                  key={t.id}
                  className={`pointer-events-auto px-4 py-3 rounded-2xl border shadow-lg text-xs sm:text-sm font-bold flex items-center gap-2.5 transition-all ${
                      t.variant === 'coral'
                          ? 'bg-[#BE123C] text-white border-[#FECDD3]'
                          : 'bg-[#1D4ED8] text-white border-[#BFDBFE]'
                  }`}
              >
                {t.variant === 'coral' ? <AlertCircle className="w-4 h-4 flex-shrink-0" /> : <CheckCircle2 className="w-4 h-4 flex-shrink-0" />}
                <span>{t.message}</span>
              </div>
          ))}
        </div>

        {/* Header */}
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#DBEAFE]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-20">
              <button
                  type="button"
                  onClick={() => navigateToSection('overview')}
                  aria-label="eCatalyst Tuition Home"
                  className="flex items-center gap-3 group text-left"
              >
                <div className="w-11 h-11 flex-shrink-0 transition-transform duration-300 group-hover:scale-105">
                  <BrandEmblem className="w-full h-full" />
                </div>
                <div className="flex flex-col leading-none">
                  <span className="font-heading font-bold text-xl sm:text-2xl tracking-tight text-[#1D4ED8]">eCatalyst</span>
                  <span className="font-heading font-bold text-xs sm:text-sm tracking-wide text-[#E11D48] mt-0.5">Tuition</span>
                </div>
              </button>

              <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-1 lg:gap-2">
                <button type="button" onClick={() => navigateToSection('overview')} className="px-3.5 py-2 rounded-full text-sm font-bold text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] transition-colors">
                  GCSE &amp; A-Level
                </button>
                <button type="button" onClick={() => navigateToSection('how-it-works')} className="px-3.5 py-2 rounded-full text-sm font-bold text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] transition-colors">
                  How It Works
                </button>
                <button type="button" onClick={() => navigateToSection('exam-boards')} className="px-3.5 py-2 rounded-full text-sm font-bold text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] transition-colors">
                  Exam Boards
                </button>
                <button type="button" onClick={() => navigateToSection('resources')} className="px-3.5 py-2 rounded-full text-sm font-bold text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] transition-colors">
                  Free Revision Guides
                </button>
                <button type="button" onClick={() => navigateToSection('faq')} className="px-3.5 py-2 rounded-full text-sm font-bold text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] transition-colors">
                  FAQ
                </button>
                <button
                    type="button"
                    onClick={() => navigateToSection('contact', true)}
                    className="ml-2 px-5 py-2.5 rounded-full text-sm font-bold bg-[#E11D48] text-white hover:bg-[#BE123C] shadow-sm transition-all"
                >
                  Book Free Consultation
                </button>
              </nav>

              <button
                  type="button"
                  onClick={() => setMobileMenuOpen((prev) => !prev)}
                  aria-expanded={mobileMenuOpen}
                  aria-controls="mobile-menu"
                  aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                  className="md:hidden p-3 rounded-xl border border-[#DBEAFE] bg-[#F4F9FF] text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
              <nav id="mobile-menu" aria-label="Mobile Navigation" className="md:hidden border-t border-[#DBEAFE] bg-white px-4 pt-3 pb-5 space-y-2 shadow-lg">
                <button type="button" onClick={() => navigateToSection('overview')} className="w-full text-left block px-4 py-3 rounded-xl font-bold text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]">
                  GCSE &amp; A-Level Tuition
                </button>
                <button type="button" onClick={() => navigateToSection('how-it-works')} className="w-full text-left block px-4 py-3 rounded-xl font-bold text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]">
                  How It Works (3 Simple Steps)
                </button>
                <button type="button" onClick={() => navigateToSection('exam-boards')} className="w-full text-left block px-4 py-3 rounded-xl font-bold text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]">
                  All UK Exam Boards
                </button>
                <button type="button" onClick={() => navigateToSection('resources')} className="w-full text-left block px-4 py-3 rounded-xl font-bold text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]">
                  Free Revision Guides
                </button>
                <button type="button" onClick={() => navigateToSection('faq')} className="w-full text-left block px-4 py-3 rounded-xl font-bold text-[#0F172A] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]">
                  Parent &amp; Student FAQ
                </button>
                <button
                    type="button"
                    onClick={() => navigateToSection('contact', true)}
                    className="w-full block px-4 py-3.5 rounded-xl font-bold text-center bg-[#E11D48] text-white mt-2"
                >
                  Book Free Consultation
                </button>
              </nav>
          )}
        </header>

        <main id="main-content" tabIndex={-1}>
          {/* 1. HERO & MULTI-SUBJECT TUITION PLAN MATCHER */}
          <section id="overview" aria-labelledby="hero-heading" className="hero-bright-gradient relative pt-10 pb-14 sm:pt-14 sm:pb-20 overflow-hidden border-b border-[#DBEAFE]">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
                <div className="lg:col-span-6 text-center lg:text-left lg:pt-3">
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-[#BFDBFE] shadow-sm mb-5">
                    <Sparkles className="w-4 h-4 text-[#F59E0B]" />
                    <span className="text-xs sm:text-sm font-bold tracking-wide text-[#1D4ED8]">UK GCSE &amp; A-Level Specialist Tuition</span>
                  </div>

                  <h1 id="hero-heading" className="font-heading font-bold text-3xl sm:text-5xl text-[#0F172A] leading-[1.13] tracking-tight">
                    Turn Exam Stress Into <span className="text-[#E11D48]">Top Grades</span> Across GCSE &amp; A-Level
                  </h1>

                  <p className="mt-4 text-base sm:text-lg text-[#1E293B] leading-relaxed max-w-2xl mx-auto lg:mx-0">
                    <strong className="text-[#1D4ED8]">eCatalyst Tuition</strong> provides clear, confidence-building{' '}
                    <strong>1-to-1 and small group lessons</strong> in{' '}
                    <strong>Biology, Chemistry, Physics, Combined Science, and Maths</strong>—tailored to your student&apos;s exact exam board.
                  </p>

                  <div className="mt-5 flex flex-wrap items-center justify-center lg:justify-start gap-2" aria-label="Supported UK Exam Boards">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#334155] mr-1">All Exam Boards:</span>
                    {['AQA', 'Edexcel', 'OCR A & B', 'WJEC Eduqas', 'CCEA'].map((b, i) => (
                        <span
                            key={b}
                            className={`px-3.5 py-1 rounded-full bg-white text-xs font-bold shadow-sm border ${
                                i % 2 === 0 ? 'border-[#BFDBFE] text-[#1D4ED8]' : 'border-[#FECDD3] text-[#BE123C]'
                            }`}
                        >
                      {b}
                    </span>
                    ))}
                  </div>

                  <div className="mt-7 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3">
                    <button
                        type="button"
                        onClick={() => navigateToSection('contact', true)}
                        className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-[#E11D48] text-white font-bold text-sm sm:text-base hover:bg-[#BE123C] shadow-sm transition-all flex items-center justify-center gap-2"
                    >
                      Book a Free 15-Min Consultation
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => navigateToSection('resources')}
                        className="w-full sm:w-auto px-6 py-3.5 rounded-full bg-white border-2 border-[#1D4ED8] text-[#1D4ED8] font-bold text-sm sm:text-base hover:bg-[#EFF6FF] shadow-sm transition-all flex items-center justify-center gap-2"
                    >
                      <BookOpen className="w-4 h-4 text-[#E11D48]" />
                      Free Revision Guides
                    </button>
                  </div>
                </div>

                {/* Right Column: Build Your Tuition Plan */}
                <div className="lg:col-span-6">
                  <div className="bg-white rounded-3xl border-2 border-[#BFDBFE] p-5 sm:p-7 shadow-md" aria-labelledby="matcher-heading">
                    <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#DBEAFE]">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#E11D48]">Syllabus-Matched Tutoring</span>
                        <h2 id="matcher-heading" className="font-heading font-bold text-lg sm:text-xl text-[#0F172A]">
                          Build Your Tuition Plan
                        </h2>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-[#FEF3C7] border border-[#FDE68A] text-xs font-bold text-[#92400E]">
                      2026/27 Spaces
                    </span>
                    </div>

                    {/* Step 1: Qualification Level */}
                    <fieldset className="mt-4">
                      <legend className="block text-xs font-bold uppercase tracking-wide text-[#1E293B] mb-2">
                        1. Choose Level
                      </legend>
                      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Qualification Level">
                        {(['GCSE', 'A-Level'] as QualificationLevel[]).map((lvl) => {
                          const active = matcherLevel === lvl;
                          return (
                              <button
                                  key={lvl}
                                  type="button"
                                  role="radio"
                                  aria-checked={active}
                                  onClick={() => setMatcherLevel(lvl)}
                                  className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold border transition-all ${
                                      active
                                          ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-sm'
                                          : 'border-[#DBEAFE] bg-[#F4F9FF] text-[#0F172A] hover:bg-[#EFF6FF]'
                                  }`}
                              >
                                {lvl === 'GCSE' ? 'GCSE (Years 10–11)' : 'A-Level (Years 12–13)'}
                              </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    {/* Step 2: Multi-Subject Selection */}
                    <fieldset className="mt-4">
                      <div className="flex items-center justify-between mb-2">
                        <legend className="block text-xs font-bold uppercase tracking-wide text-[#1E293B]">
                          2. Pick One or More Subjects
                        </legend>
                        <span className="text-[11px] font-bold text-[#1D4ED8]">{activeSyllabusInfo.count} selected</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {SUBJECT_LIST.map((subject) => {
                          const isSelected = Boolean(matcherSubjectBoards[subject]);
                          return (
                              <button
                                  key={subject}
                                  type="button"
                                  aria-pressed={isSelected}
                                  onClick={() => toggleMatcherSubject(subject)}
                                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 ${
                                      isSelected
                                          ? 'bg-[#E11D48] text-white border-[#E11D48] shadow-sm'
                                          : 'border-[#DBEAFE] bg-[#F4F9FF] text-[#0F172A] hover:bg-[#EFF6FF]'
                                  }`}
                              >
                                {isSelected && <Check className="w-3.5 h-3.5 flex-shrink-0" />}
                                <span>{subject === 'Combined Science' ? 'Combined Sci' : subject}</span>
                              </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    {/* Step 3: Per-Subject Exam Board Selector */}
                    <div className="mt-4">
                      <div className="flex items-center justify-between mb-2">
                      <span className="block text-xs font-bold uppercase tracking-wide text-[#1E293B]">
                        3. Exam Board for Each Subject
                      </span>
                        <span className="text-[11px] text-[#475569] font-semibold">Can differ per subject</span>
                      </div>

                      <div className="space-y-2.5">
                        {activeSyllabusInfo.entries.map((entry) => (
                            <div key={entry.subject} className="p-3 rounded-2xl bg-[#F4F9FF] border border-[#BFDBFE]">
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <span className="font-heading font-bold text-xs sm:text-sm text-[#0F172A]">{entry.subject}</span>
                                <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#FECDD3] text-[11px] font-bold text-[#BE123C]">
                              {entry.specCode}
                            </span>
                              </div>
                              <div className="grid grid-cols-5 gap-1" role="radiogroup" aria-label={`Exam board for ${entry.subject}`}>
                                {EXAM_BOARD_LIST.map((board) => {
                                  const active = entry.board === board;
                                  return (
                                      <button
                                          key={board}
                                          type="button"
                                          role="radio"
                                          aria-checked={active}
                                          onClick={() => setMatcherBoardForSubject(entry.subject, board)}
                                          className={`py-1.5 px-1 rounded-lg text-[11px] sm:text-xs font-bold border transition-all ${
                                              active
                                                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                                  : 'bg-white border-[#DBEAFE] text-[#0F172A] hover:bg-[#EFF6FF]'
                                          }`}
                                      >
                                        {board}
                                      </button>
                                  );
                                })}
                              </div>
                            </div>
                        ))}
                      </div>
                    </div>

                    {/* Live Summary Box */}
                    <div aria-live="polite" className="mt-4 p-4 rounded-2xl bg-[#FFF9F2] border border-[#FDE68A] space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-heading font-bold text-sm sm:text-base text-[#1D4ED8]">{activeSyllabusInfo.planLabel}</p>
                        {activeSyllabusInfo.count > 1 && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[11px] font-bold text-[#92400E]">
                          Multi-Subject Plan
                        </span>
                        )}
                      </div>
                      <p className="text-xs text-[#1E293B] leading-relaxed">{activeSyllabusInfo.entries[0]?.focus}</p>
                    </div>

                    <button
                        type="button"
                        onClick={handleApplyPlanToEnquiry}
                        className="mt-4 w-full py-3.5 px-5 rounded-full bg-[#1D4ED8] text-white font-bold text-xs sm:text-sm hover:bg-[#1E40AF] shadow-sm transition-all flex items-center justify-center gap-2"
                    >
                      <span>Enquire About This Plan</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 2. HOW IT WORKS IN 3 EASY STEPS */}
          <section id="how-it-works" aria-labelledby="steps-heading" className="py-14 sm:py-16 bg-white border-b border-[#DBEAFE]">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="inline-block px-3.5 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-bold uppercase tracking-wider text-[#1D4ED8] mb-3">
                Simple &amp; Stress-Free
              </span>
                <h2 id="steps-heading" className="font-heading font-bold text-2xl sm:text-3xl text-[#0F172A]">
                  How Getting Started Works in 3 Easy Steps
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-6 rounded-3xl bg-[#F4F9FF] border border-[#DBEAFE]">
                  <div className="w-10 h-10 rounded-2xl bg-[#1D4ED8] text-white font-heading font-bold text-lg flex items-center justify-center mb-4">
                    1
                  </div>
                  <h3 className="font-heading font-bold text-lg text-[#0F172A]">Pick Your Subjects &amp; Boards</h3>
                  <p className="mt-2 text-sm text-[#1E293B] leading-relaxed">
                    Use the plan builder above or scroll straight to our short form to let us know whether your student is taking GCSE or A-Level and which exam boards they sit.
                  </p>
                </div>

                <div className="p-6 rounded-3xl bg-[#FFF1F2]/60 border border-[#FECDD3]">
                  <div className="w-10 h-10 rounded-2xl bg-[#E11D48] text-white font-heading font-bold text-lg flex items-center justify-center mb-4">
                    2
                  </div>
                  <h3 className="font-heading font-bold text-lg text-[#0F172A]">Have a Free 15-Minute Chat</h3>
                  <p className="mt-2 text-sm text-[#1E293B] leading-relaxed">
                    We reply within 24 hours to arrange a relaxed, no-obligation call to discuss recent mock grades, tricky topics, and whether 1-to-1 or small group lessons fit best.
                  </p>
                </div>

                <div className="p-6 rounded-3xl bg-[#FFF9F2] border border-[#FDE68A]">
                  <div className="w-10 h-10 rounded-2xl bg-[#F59E0B] text-white font-heading font-bold text-lg flex items-center justify-center mb-4">
                    3
                  </div>
                  <h3 className="font-heading font-bold text-lg text-[#0F172A]">Start Weekly Guided Lessons</h3>
                  <p className="mt-2 text-sm text-[#1E293B] leading-relaxed">
                    Students join interactive online sessions with clear visual notes, past-paper walkthroughs, and regular parent progress updates after every topic milestone.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 3. UK EXAM BOARDS SECTION */}
          <section id="exam-boards" aria-labelledby="boards-heading" className="py-14 sm:py-18 bg-[#F4F9FF] border-b border-[#DBEAFE]">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="text-center max-w-3xl mx-auto mb-10">
              <span className="inline-block px-3.5 py-1 rounded-full bg-white border border-[#BFDBFE] text-xs font-bold uppercase tracking-wider text-[#1D4ED8] mb-3">
                100% Syllabus-Aligned
              </span>
                <h2 id="boards-heading" className="font-heading font-bold text-2xl sm:text-4xl text-[#0F172A]">
                  Every UK Exam Board Covered for GCSE &amp; A-Level
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {EXAM_BOARDS_INFO.map((board) => (
                    <article
                        key={board.badge}
                        className={`bg-white rounded-3xl border p-5 shadow-sm hover:shadow-md transition-all ${
                            board.accent === 'blue' ? 'border-[#DBEAFE]' : 'border-[#FECDD3]'
                        }`}
                    >
                  <span
                      className={`inline-block px-3 py-1 rounded-full text-white text-xs font-bold mb-3 ${
                          board.accent === 'blue' ? 'bg-[#1D4ED8]' : 'bg-[#E11D48]'
                      }`}
                  >
                    {board.badge}
                  </span>
                      <h3 className="font-heading font-bold text-lg text-[#0F172A]">{board.title}</h3>
                      <p className="mt-1.5 text-xs sm:text-sm text-[#334155] leading-relaxed">{board.description}</p>
                    </article>
                ))}
              </div>
            </div>
          </section>

          {/* 4. FREE REVISION RESOURCES HUB */}
          <section id="resources" aria-labelledby="resources-heading" className="py-16 sm:py-20 bg-white border-b border-[#DBEAFE]">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
                <div>
                <span className="inline-block px-3.5 py-1 rounded-full bg-[#FFF1F2] border border-[#FECDD3] text-xs font-bold uppercase tracking-wider text-[#BE123C] mb-3">
                  Free Academic Library
                </span>
                  <h2 id="resources-heading" className="font-heading font-bold text-2xl sm:text-4xl text-[#0F172A]">
                    GCSE &amp; A-Level Revision Guides &amp; Checklists
                  </h2>
                </div>

                <div className="w-full md:w-80">
                  <label htmlFor="resource-search" className="block text-xs font-bold uppercase tracking-wide text-[#1E293B] mb-1.5">
                    Search Guides or Exam Boards
                  </label>
                  <div className="relative">
                    <input
                        id="resource-search"
                        type="search"
                        value={resourceSearch}
                        onChange={(e) => setResourceSearch(e.target.value)}
                        placeholder="e.g. Organic, Quadratics, AQA..."
                        className="w-full pl-10 pr-4 py-2.5 rounded-full bg-[#F4F9FF] border border-[#BFDBFE] text-sm text-[#0F172A] placeholder-[#475569] focus:border-[#1D4ED8] focus:bg-white transition-colors"
                    />
                    <Search className="w-4 h-4 text-[#1D4ED8] absolute left-3.5 top-3" />
                  </div>
                </div>
              </div>

              <div role="group" aria-label="Filter study resources by subject" className="flex flex-wrap items-center gap-2 mb-5">
                {[
                  { id: 'All', label: 'All Resources' },
                  { id: 'Science', label: 'GCSE & A-Level Science' },
                  { id: 'Maths', label: 'GCSE & A-Level Maths' },
                  { id: 'Exam Prep', label: 'Exam Technique' }
                ].map((cat) => {
                  const selected = resourceFilter === cat.id;
                  return (
                      <button
                          key={cat.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setResourceFilter(cat.id)}
                          className={`px-4 py-2.5 rounded-full text-sm font-bold transition-all ${
                              selected
                                  ? 'bg-[#1D4ED8] text-white'
                                  : 'bg-[#F4F9FF] text-[#0F172A] border border-[#DBEAFE] hover:bg-[#EFF6FF]'
                          }`}
                      >
                        {cat.label}
                      </button>
                  );
                })}
              </div>

              <p aria-live="polite" className="text-xs font-bold text-[#334155] mb-5">
                Showing {filteredResources.length} free revision {filteredResources.length === 1 ? 'guide' : 'guides'}
              </p>

              {filteredResources.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredResources.map((resource) => (
                        <article
                            key={resource.id}
                            className="bg-white rounded-3xl border border-[#DBEAFE] p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <span className="px-3 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-xs font-bold">{resource.category}</span>
                              <span className="text-[11px] font-bold text-[#BE123C]">Free Study Sheet</span>
                            </div>
                            <h3 className="font-heading font-bold text-lg text-[#0F172A] leading-snug">{resource.title}</h3>
                            <p className="text-xs font-semibold text-[#475569] mt-1">{resource.level}</p>
                            <p className="text-xs sm:text-sm text-[#1E293B] mt-3 leading-relaxed">{resource.summary}</p>
                          </div>

                          <div className="mt-5 pt-4 border-t border-[#DBEAFE] flex items-center gap-2.5">
                            <button
                                type="button"
                                onClick={() => setPreviewResource(resource)}
                                className="flex-1 py-2.5 px-3 rounded-full bg-[#F4F9FF] border border-[#BFDBFE] text-xs font-bold text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors flex items-center justify-center gap-1.5"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Preview
                            </button>
                            <button
                                type="button"
                                onClick={() => handleDownloadGuide(resource)}
                                className="flex-1 py-2.5 px-3 rounded-full bg-[#E11D48] text-white text-xs font-bold hover:bg-[#BE123C] transition-colors flex items-center justify-center gap-1.5"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download
                            </button>
                          </div>
                        </article>
                    ))}
                  </div>
              ) : (
                  <div role="status" className="text-center py-12 bg-[#F4F9FF] rounded-3xl border border-[#DBEAFE]">
                    <p className="font-heading font-bold text-lg text-[#0F172A]">No matching study guides found</p>
                    <p className="text-sm text-[#334155] mt-1">Try clearing your search or selecting &ldquo;All Resources&rdquo; above.</p>
                    <button
                        type="button"
                        onClick={() => {
                          setResourceFilter('All');
                          setResourceSearch('');
                        }}
                        className="mt-4 px-5 py-2.5 rounded-full bg-[#1D4ED8] text-white text-sm font-bold hover:bg-[#1E40AF]"
                    >
                      Reset Filters
                    </button>
                  </div>
              )}
            </div>
          </section>

          {/* 5. FAQ ACCORDION */}
          <section id="faq" aria-labelledby="faq-heading" className="py-16 sm:py-20 bg-[#FFF9F2] border-b border-[#FDE68A]/70">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="text-center mb-10">
              <span className="inline-block px-3.5 py-1 rounded-full bg-[#FEF3C7] border border-[#FDE68A] text-xs font-bold uppercase tracking-wider text-[#92400E] mb-3">
                Common Questions
              </span>
                <h2 id="faq-heading" className="font-heading font-bold text-2xl sm:text-4xl text-[#0F172A]">
                  Frequently Asked Questions
                </h2>
              </div>

              <div className="space-y-3">
                {FAQ_ITEMS.map((item) => {
                  const isOpen = openFaqId === item.id;
                  return (
                      <div key={item.id} className="bg-white rounded-2xl border border-[#DBEAFE] overflow-hidden shadow-sm">
                        <h3>
                          <button
                              type="button"
                              aria-expanded={isOpen}
                              onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                              className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 font-heading font-bold text-base sm:text-lg text-[#0F172A] hover:bg-[#F4F9FF] transition-colors"
                          >
                            <span>{item.question}</span>
                            <ChevronDown
                                className={`w-5 h-5 text-[#E11D48] flex-shrink-0 transition-transform duration-200 ${
                                    isOpen ? 'rotate-180' : ''
                                }`}
                            />
                          </button>
                        </h3>
                        {isOpen && <div className="px-6 pb-5 text-sm sm:text-base text-[#1E293B] leading-relaxed">{item.answer}</div>}
                      </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 6. CONTACT & MULTI-SUBJECT ENQUIRY FORM */}
          <section id="contact" aria-labelledby="contact-heading" className="py-16 sm:py-24 bg-[#F4F9FF]">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
              <div ref={enquiryCardRef} className="bg-white rounded-[2rem] border-2 border-[#BFDBFE] p-6 sm:p-10 lg:p-12 shadow-md">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                  <div className="lg:col-span-5 space-y-6">
                    <div>
                    <span className="inline-block px-3.5 py-1 rounded-full bg-[#FFF1F2] border border-[#FECDD3] text-xs font-bold uppercase tracking-wider text-[#BE123C] mb-3">
                      Enquire Now
                    </span>
                      <h2 id="contact-heading" className="font-heading font-bold text-2xl sm:text-3xl text-[#0F172A] leading-tight">
                        Book Your Free GCSE or A-Level Consultation
                      </h2>
                      <p className="mt-3 text-sm sm:text-base text-[#1E293B] leading-relaxed">
                        Tell us your year group, subjects, and exam boards. Our academic team will reply within 24 hours with availability and a tailored study plan.
                      </p>
                    </div>

                    <div className="space-y-4 pt-2">
                      <div className="flex items-center gap-3.5">
                        <div className="w-10 h-10 rounded-2xl bg-[#FFF1F2] border border-[#FECDD3] flex items-center justify-center text-[#E11D48] flex-shrink-0">
                          <Mail className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-[#475569] uppercase">Direct Email</p>
                          <a
                              href="mailto:hello@ecatalysttuition.co.uk"
                              className="text-sm font-bold text-[#1D4ED8] underline decoration-[#1D4ED8]/40 hover:decoration-[#1D4ED8]"
                          >
                            hello@ecatalysttuition.co.uk
                          </a>
                        </div>
                      </div>

                      <div className="flex items-center gap-3.5">
                        <div className="w-10 h-10 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#1D4ED8] flex-shrink-0">
                          <Clock className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-[#475569] uppercase">Tuition Formats</p>
                          <p className="text-sm font-bold text-[#0F172A]">1-to-1 Online &amp; Small Group Classes</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-7 bg-[#F4F9FF] rounded-3xl border border-[#DBEAFE] p-6 sm:p-8">
                    {!submittedEnquiry ? (
                        <form onSubmit={handleEnquirySubmit} noValidate className="space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label htmlFor="contact-name" className="block text-xs font-bold uppercase tracking-wide text-[#0F172A] mb-1.5">
                                Student or Parent Name <span className="text-[#E11D48]">*</span>
                              </label>
                              <input
                                  ref={nameInputRef}
                                  id="contact-name"
                                  type="text"
                                  value={formData.name}
                                  onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                                  placeholder="e.g. Alex Taylor"
                                  className="w-full px-4 py-3 rounded-xl bg-white border border-[#BFDBFE] text-sm text-[#0F172A]"
                              />
                              {formErrors.name && <p className="text-xs text-[#BE123C] font-bold mt-1">{formErrors.name}</p>}
                            </div>

                            <div>
                              <label htmlFor="contact-email" className="block text-xs font-bold uppercase tracking-wide text-[#0F172A] mb-1.5">
                                Email Address <span className="text-[#E11D48]">*</span>
                              </label>
                              <input
                                  id="contact-email"
                                  type="email"
                                  value={formData.email}
                                  onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                                  placeholder="you@example.com"
                                  className="w-full px-4 py-3 rounded-xl bg-white border border-[#BFDBFE] text-sm text-[#0F172A]"
                              />
                              {formErrors.email && <p className="text-xs text-[#BE123C] font-bold mt-1">{formErrors.email}</p>}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label htmlFor="contact-phone" className="block text-xs font-bold uppercase tracking-wide text-[#0F172A] mb-1.5">
                                Phone Number <span className="text-[#475569] font-normal normal-case">(Optional)</span>
                              </label>
                              <input
                                  id="contact-phone"
                                  type="tel"
                                  value={formData.phone}
                                  onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
                                  placeholder="e.g. 07700 900123"
                                  className="w-full px-4 py-3 rounded-xl bg-white border border-[#BFDBFE] text-sm text-[#0F172A]"
                              />
                            </div>

                            <div>
                              <label htmlFor="contact-level" className="block text-xs font-bold uppercase tracking-wide text-[#0F172A] mb-1.5">
                                Qualification Level
                              </label>
                              <select
                                  id="contact-level"
                                  value={formData.level}
                                  onChange={(e) => setFormData((prev) => ({ ...prev, level: e.target.value }))}
                                  className="w-full px-3.5 py-3 rounded-xl bg-white border border-[#BFDBFE] text-sm text-[#0F172A]"
                              >
                                <option value="GCSE (Years 10–11)">GCSE (Years 10–11)</option>
                                <option value="A-Level (Years 12–13)">A-Level (Years 12–13)</option>
                                <option value="KS3 (Years 7–9)">KS3 (Years 7–9)</option>
                              </select>
                            </div>
                          </div>

                          <div>
                        <span className="block text-xs font-bold uppercase tracking-wide text-[#0F172A] mb-1.5">
                          Subjects Needed (Select 1 or More)
                        </span>
                            <div className="flex flex-wrap gap-1.5">
                              {SUBJECT_LIST.map((subject) => {
                                const selected = Boolean(formData.subjectBoards[subject]);
                                return (
                                    <button
                                        key={subject}
                                        type="button"
                                        aria-pressed={selected}
                                        onClick={() => toggleFormSubject(subject)}
                                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all flex items-center gap-1 ${
                                            selected
                                                ? 'bg-[#E11D48] text-white border-[#E11D48]'
                                                : 'bg-white text-[#0F172A] border-[#BFDBFE] hover:bg-[#EFF6FF]'
                                        }`}
                                    >
                                      {selected && <Check className="w-3 h-3" />}
                                      <span>{subject}</span>
                                    </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="space-y-2">
                        <span className="block text-xs font-bold uppercase tracking-wide text-[#0F172A]">
                          Exam Board per Selected Subject
                        </span>
                            {(Object.entries(formData.subjectBoards) as [SubjectName, string][]).map(([subject, board]) => (
                                <div
                                    key={subject}
                                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[#BFDBFE]"
                                >
                                  <span className="text-xs font-bold text-[#1D4ED8]">{subject}</span>
                                  <select
                                      aria-label={`Exam board for ${subject}`}
                                      value={board}
                                      onChange={(e) => setFormBoardForSubject(subject, e.target.value)}
                                      className="px-3 py-1.5 rounded-lg bg-[#F4F9FF] border border-[#DBEAFE] text-xs font-bold text-[#0F172A]"
                                  >
                                    {EXAM_BOARD_LIST.map((b) => (
                                        <option key={b} value={b}>
                                          {b}
                                        </option>
                                    ))}
                                    <option value="Not Sure Yet">Not Sure Yet</option>
                                  </select>
                                </div>
                            ))}
                          </div>

                          <div>
                            <label htmlFor="contact-message" className="block text-xs font-bold uppercase tracking-wide text-[#0F172A] mb-1.5">
                              How Can We Help? <span className="text-[#E11D48]">*</span>
                            </label>
                            <textarea
                                id="contact-message"
                                rows={4}
                                value={formData.message}
                                onChange={(e) => setFormData((prev) => ({ ...prev, message: e.target.value }))}
                                placeholder="Tell us about current grades, target grades, upcoming mocks..."
                                className="w-full px-4 py-3 rounded-xl bg-white border border-[#BFDBFE] text-sm text-[#0F172A]"
                            />
                            {formErrors.message && <p className="text-xs text-[#BE123C] font-bold mt-1">{formErrors.message}</p>}
                          </div>

                          <button
                              type="submit"
                              disabled={isSubmitting}
                              className="w-full py-3.5 px-6 rounded-full bg-[#E11D48] text-white font-bold text-sm sm:text-base hover:bg-[#BE123C] disabled:opacity-70 shadow-sm transition-all flex items-center justify-center gap-2"
                          >
                            <span>{isSubmitting ? 'Sending Enquiry...' : 'Send Enquiry to eCatalyst Tuition'}</span>
                            <Send className="w-4 h-4" />
                          </button>
                        </form>
                    ) : (
                        <div role="status" aria-live="polite" className="text-center py-8 px-4 space-y-4">
                          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto text-3xl font-bold">
                            ✓
                          </div>
                          <h3 className="font-heading font-bold text-2xl text-[#0F172A]">
                            Thank You, {submittedEnquiry.name.split(' ')[0]}!
                          </h3>
                          <p className="text-sm text-[#1E293B] max-w-md mx-auto leading-relaxed">
                            Your enquiry for{' '}
                            <strong className="text-[#1D4ED8]">
                              {submittedEnquiry.level} &bull; {submittedEnquiry.summaryPairs}
                            </strong>{' '}
                            has been received. Our tutoring team will reply to{' '}
                            <strong className="text-[#E11D48]">{submittedEnquiry.email}</strong> within 24 hours.
                          </p>
                          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white border border-[#BFDBFE] text-xs font-bold text-[#1D4ED8]">
                            Enquiry Received &bull; Reply Within 24 Hours
                          </div>
                          <div className="pt-3">
                            <button
                                type="button"
                                onClick={handleResetEnquiry}
                                className="px-6 py-2.5 rounded-full bg-white border border-[#BFDBFE] text-sm font-bold text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors"
                            >
                              Send Another Enquiry
                            </button>
                          </div>
                        </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </main>

        {/* SLEEK ROYAL BLUE FOOTER */}
        <footer className="bg-[#1D4ED8] text-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
              <button
                  type="button"
                  onClick={() => navigateToSection('overview')}
                  className="flex items-center gap-2.5 text-left group"
                  aria-label="Back to top of eCatalyst Tuition"
              >
                <div className="w-9 h-9 bg-white rounded-xl p-1 flex items-center justify-center shadow-sm transition-transform group-hover:scale-105">
                  <BrandEmblem className="w-full h-full" />
                </div>
                <span className="font-heading font-bold text-base text-white">
                eCatalyst <span className="text-[#FDE68A]">Tuition</span>
              </span>
              </button>

              <nav aria-label="Footer Navigation" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs sm:text-sm font-semibold text-white/90">
                {[
                  { id: 'overview', label: 'GCSE & A-Level' },
                  { id: 'how-it-works', label: 'How It Works' },
                  { id: 'exam-boards', label: 'Exam Boards' },
                  { id: 'resources', label: 'Revision Guides' },
                  { id: 'faq', label: 'FAQ' },
                  { id: 'contact', label: 'Contact' }
                ].map((link) => (
                    <button
                        key={link.id}
                        type="button"
                        onClick={() => navigateToSection(link.id, link.id === 'contact')}
                        className="hover:text-[#FDE68A] transition-colors"
                    >
                      {link.label}
                    </button>
                ))}
              </nav>

              <a
                  href="mailto:hello@ecatalysttuition.co.uk"
                  className="text-xs sm:text-sm font-bold text-white hover:text-[#FDE68A] underline decoration-white/40 hover:decoration-[#FDE68A] transition-colors"
              >
                hello@ecatalysttuition.co.uk
              </a>
            </div>

            <div className="mt-6 pt-6 border-t border-white/20 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/85">
              <p>&copy; {new Date().getFullYear()} eCatalyst Tuition. All rights reserved.</p>
              <p>AQA &bull; Edexcel &bull; OCR &bull; WJEC &bull; CCEA &bull; UK Online Tutoring</p>
            </div>
          </div>
        </footer>

        {/* STUDY GUIDE PREVIEW DIALOG MODAL */}
        {previewResource && (
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="modal-title"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setPreviewResource(null);
                }}
                className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-sm"
            >
              <div className="bg-white rounded-3xl border-2 border-[#BFDBFE] max-w-2xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
                <div className="px-6 py-5 bg-[#F4F9FF] border-b border-[#DBEAFE] flex items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className="px-3 py-0.5 rounded-full text-xs font-bold bg-[#1D4ED8] text-white">{previewResource.category}</span>
                      <span className="text-xs font-bold text-[#BE123C]">{previewResource.level}</span>
                    </div>
                    <h3 id="modal-title" className="font-heading font-bold text-xl sm:text-2xl text-[#0F172A]">
                      {previewResource.title}
                    </h3>
                  </div>
                  <button
                      ref={modalCloseBtnRef}
                      type="button"
                      onClick={() => setPreviewResource(null)}
                      aria-label="Close study guide preview"
                      className="p-2.5 rounded-full bg-white border border-[#BFDBFE] text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div tabIndex={0} className="p-6 sm:p-8 overflow-y-auto space-y-5 text-sm sm:text-base text-[#1E293B] leading-relaxed">
                  <p className="text-[#1E293B] font-medium">{previewResource.summary}</p>
                  <div className="p-4 rounded-2xl bg-[#F4F9FF] border border-[#BFDBFE] space-y-2.5">
                    <h4 className="font-heading font-bold text-sm uppercase tracking-wide text-[#1D4ED8]">
                      Syllabus Checkpoints &amp; Formulas
                    </h4>
                    <ul className="space-y-2 text-sm text-[#0F172A]">
                      {previewResource.keyPoints.map((pt, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="text-[#E11D48] font-bold">&bull;</span>
                            <span>{pt}</span>
                          </li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#FFF9F2] border border-[#FDE68A]">
                    <p className="font-heading font-bold text-sm text-[#92400E]">★ Examiner Mark-Scheme Tip</p>
                    <p className="text-xs sm:text-sm text-[#1E293B] mt-1">{previewResource.examTip}</p>
                  </div>
                </div>

                <div className="px-6 py-4 bg-[#F4F9FF] border-t border-[#DBEAFE] flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-[#334155]">Formatted for A4 printing &amp; offline study</span>
                  <div className="flex items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => setPreviewResource(null)}
                        className="px-4 py-2.5 rounded-full bg-white border border-[#BFDBFE] text-xs sm:text-sm font-bold text-[#1D4ED8] hover:bg-[#EFF6FF]"
                    >
                      Close
                    </button>
                    <button
                        type="button"
                        onClick={() => handleDownloadGuide(previewResource)}
                        className="px-5 py-2.5 rounded-full bg-[#E11D48] text-white text-xs sm:text-sm font-bold hover:bg-[#BE123C] flex items-center gap-2 shadow-sm"
                    >
                      <Download className="w-4 h-4" />
                      Download Study Sheet
                    </button>
                  </div>
                </div>
              </div>
            </div>
        )}
      </div>
  );
}

export default function App() {
  return (
      <AppErrorBoundary>
        <ECatalystApp />
      </AppErrorBoundary>
  );
}