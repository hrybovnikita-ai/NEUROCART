"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  BrainCircuit,
  ShieldCheck,
  Zap,
  Database,
  TrendingUp,
  Users,
  ArrowUpRight,
  ChevronDown,
  Layers,
  Cpu,
  ChartNoAxesCombined,
  ScanSearch,
  ShoppingBag,
  Package,
} from "lucide-react";

const modules = [
  {
    title: "AI Recommendations",
    description: "Generate personalized product recommendations using machine learning.",
    icon: BrainCircuit,
    technology: "PyTorch · Scikit-learn",
    color: "#a855f7",
  },
  {
    title: "Visual Search",
    description: "Discover similar products through intelligent image recognition.",
    icon: ScanSearch,
    technology: "PyTorch · Torchvision",
    color: "#38bdf8",
  },
  {
    title: "Demand Forecast",
    description: "Predict future product demand using historical sales data.",
    icon: TrendingUp,
    technology: "Keras · Pandas",
    color: "#a3e635",
  },
  {
    title: "Customer Insights",
    description: "Understand customer preferences and purchasing behavior.",
    icon: Users,
    technology: "Scikit-learn · NumPy",
    color: "#f59e0b",
  },
];

interface LandingSectionsProps {
  isAuthenticated: boolean;
  onNavigate: (page: string) => void;
  onGetStarted: (button: HTMLButtonElement) => void;
}

export default function LandingSections({
  isAuthenticated,
  onNavigate,
  onGetStarted,
}: LandingSectionsProps) {
  const reducedMotion = useReducedMotion();

  const reveal = {
    initial: reducedMotion ? (false as const) : { opacity: 0, y: 18 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.1 },
    transition: reducedMotion
      ? { duration: 0 }
      : { type: "spring" as const, stiffness: 320, damping: 28, mass: 0.7 },
  };

  const benefits = [
    {
      icon: BrainCircuit,
      title: "Intelligent Commerce",
      text: "Manage your catalog and use sales history with local product-discovery models.",
    },
    {
      icon: Zap,
      title: "Modern Performance",
      text: "A responsive workspace built with Next.js and TypeScript.",
    },
    {
      icon: ShieldCheck,
      title: "Secure Workspace",
      text: "Account sessions with Better Auth and server-side access controls.",
    },
    {
      icon: Cpu,
      title: "Local AI",
      text: "Run Python and PyTorch recommendations and visual search without paid AI API keys.",
    },
  ];

  const steps = [
    { icon: Database, title: "Connect data", text: "Prepare product, customer and sales datasets." },
    { icon: BrainCircuit, title: "Analyze", text: "Rank products with a local model trained on commerce features." },
    { icon: TrendingUp, title: "Discover", text: "Find visually similar products with local image embeddings." },
    { icon: ChartNoAxesCombined, title: "Optimize", text: "Turn insights into commerce decisions." },
  ];

  const questions: [string, string][] = [
    ["What is NEUROCART?", "An intelligent commerce workspace combining owner-scoped product management, analytics and local AI."],
    ["Can I explore without an account?", "Yes. The public dashboard displays demo data. Restricted features require sign-in."],
    ["Do I need paid AI API keys?", "No. Recommendations and visual search run locally with PyTorch; pretrained image weights are cached on first use."],
    ["Are the AI modules ready?", "Product recommendations and Visual Search are connected to the local Python engine. Other AI modules are still in development."],
    ["What powers the backend?", "Next.js, Prisma, PostgreSQL and Better Auth connect to a local FastAPI/PyTorch AI Engine."],
  ];

  const cardClass =
    "nc-card min-w-0 rounded-[16px] p-6 hover:shadow-[0_0_28px_rgba(168,85,247,0.12)] md:p-7";

  return (
    <div className="space-y-20 py-12 md:space-y-28 min-[1920px]:space-y-32">
      <motion.section {...reveal} id="why-neurocart" className="scroll-mt-28">
        <SectionHeading
          eyebrow="Built for the future"
          title="Why NEUROCART?"
          description="One workspace for commerce, analytics and artificial intelligence."
        />
        <div className="grid gap-5 sm:grid-cols-2 2xl:grid-cols-4 min-[1920px]:gap-6">
          {benefits.map(({ icon: Icon, title, text }, index) => (
            <motion.article
              key={title}
              initial={reducedMotion ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.06, duration: reducedMotion ? 0 : 0.4 }}
              whileHover={reducedMotion ? undefined : { y: -6 }}
              className={cardClass}
            >
              <Icon size={30} className="mb-6 text-purple-400" />
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400">{text}</p>
            </motion.article>
          ))}
        </div>
      </motion.section>

      <motion.section
        {...reveal}
        id="how-it-works"
        className="scroll-mt-28 nc-gradient-border overflow-hidden"
      >
        <div className="nc-gradient-border-inner p-6 md:p-12">
          <SectionHeading
            eyebrow="Workflow"
            title="From data to decisions"
            description="Connect commerce data to live analytics and local AI."
          />
          <div className="grid gap-5 sm:grid-cols-2 2xl:grid-cols-4">
            {steps.map(({ icon: Icon, title, text }, i) => (
              <motion.article
                key={title}
                whileHover={reducedMotion ? undefined : { scale: 1.02 }}
                className="nc-card relative p-6"
              >
                <span className="absolute right-5 top-4 text-4xl font-bold text-white/10">
                  0{i + 1}
                </span>
                <Icon size={30} className="mb-6 text-lime-400" />
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-3 text-sm text-zinc-400">{text}</p>
              </motion.article>
            ))}
          </div>
        </div>
      </motion.section>

      <motion.section {...reveal} id="capabilities" className="scroll-mt-28">
        <SectionHeading
          eyebrow="Platform features"
          title="Intelligence for every workflow"
          description="Explore local recommendations and visual product search."
        />
        <div className="grid gap-5 md:grid-cols-2 min-[1920px]:grid-cols-2 min-[2560px]:gap-8">
          {modules.map(({ icon: Icon, title, description, color, technology }) => (
            <motion.article
              key={title}
              whileHover={reducedMotion ? undefined : { y: -4 }}
              className={cardClass}
            >
              <Icon size={32} style={{ color }} className="mb-5" />
              <h3 className="text-xl font-semibold">{title}</h3>
              <p className="mt-3 text-sm text-zinc-400">{description}</p>
              <p className="mt-4 text-xs text-zinc-500">{technology}</p>
              <button
                type="button"
                onClick={() => onNavigate(title)}
                className="nc-btn mt-6 inline-flex items-center gap-2 text-sm font-medium text-purple-400 hover:text-purple-300"
              >
                Explore {title.toLowerCase()}
                <ArrowUpRight size={16} />
              </button>
            </motion.article>
          ))}
        </div>
      </motion.section>

      <motion.section {...reveal} id="architecture" className="scroll-mt-28">
        <SectionHeading
          eyebrow="System design"
          title="AI Architecture"
          description="Current web infrastructure and local Python inference services."
        />
        <div className="grid gap-4 md:grid-cols-3 min-[1920px]:gap-6">
          {[
            { icon: Layers, title: "Application", text: "Next.js · React · TypeScript" },
            { icon: Database, title: "Data & API", text: "Next.js Route Handlers · Prisma · PostgreSQL" },
            { icon: Cpu, title: "Local ML Engine", text: "Python · FastAPI · PyTorch · Torchvision" },
          ].map(({ icon: Icon, title, text }) => (
            <article key={title} className={cardClass}>
              <Icon size={32} className="mb-5 text-purple-400" />
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-3 text-sm text-zinc-400">{text}</p>
            </article>
          ))}
        </div>
      </motion.section>

      <motion.section {...reveal} id="use-cases" className="scroll-mt-28">
        <SectionHeading
          eyebrow="Use cases"
          title="Built for modern commerce"
          description="Explore practical applications of the commerce and AI workspaces."
        />
        <div className="grid gap-5 md:grid-cols-3">
          {[
            { icon: ShoppingBag, title: "Online Stores", text: "Improve product discovery and personalized shopping." },
            { icon: Package, title: "Inventory Teams", text: "Use sales history to plan stock and forecast demand." },
            { icon: Users, title: "Business Analysts", text: "Explore customer behavior and commerce trends." },
          ].map(({ icon: Icon, title, text }) => (
            <article key={title} className={cardClass}>
              <Icon size={30} className="mb-5 text-lime-400" />
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-3 text-sm text-zinc-400">{text}</p>
            </article>
          ))}
        </div>
      </motion.section>

      <motion.section
        {...reveal}
        id="security"
        className="scroll-mt-28 grid items-center gap-8 nc-gradient-border md:grid-cols-2"
      >
        <div className="nc-gradient-border-inner p-8 md:p-12">
          <p className="text-xs uppercase tracking-widest text-lime-400">Security & Privacy</p>
          <h2 className="mt-4 text-3xl font-bold md:text-5xl">Your workspace. Your data.</h2>
          <p className="mt-5 leading-relaxed text-zinc-400">
            Better Auth sessions, PostgreSQL and server-side authorization form the foundation for
            protected account data.
          </p>
        </div>
        <div className="flex justify-center p-8">
          <motion.div
            animate={reducedMotion ? undefined : { y: [0, -8, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            className="nc-card nc-glow-purple p-12"
          >
            <ShieldCheck size={112} strokeWidth={1} className="text-purple-400" />
          </motion.div>
        </div>
      </motion.section>

      <motion.section {...reveal} id="faq" className="scroll-mt-28">
        <SectionHeading eyebrow="Questions & Answers" title="Frequently Asked Questions" />
        <div className="mx-auto max-w-4xl space-y-4">
          {questions.map(([question, answer]) => (
            <motion.details
              key={question}
              whileHover={reducedMotion ? undefined : { scale: 1.005 }}
              className="group nc-card open:border-purple-500/40 open:shadow-[0_0_24px_rgba(168,85,247,0.15)]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-6 font-medium [&::-webkit-details-marker]:hidden">
                {question}
                <ChevronDown
                  size={20}
                  className="shrink-0 text-purple-400 transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="px-6 pb-6 text-sm leading-relaxed text-zinc-400">{answer}</p>
            </motion.details>
          ))}
        </div>
      </motion.section>

      <motion.section
        {...reveal}
        className="relative overflow-hidden nc-gradient-border text-center"
      >
        <div className="nc-gradient-border-inner px-6 py-20">
          <BrainCircuit
            size={280}
            strokeWidth={0.5}
            className="pointer-events-none absolute -right-16 -top-16 text-purple-500/10"
          />
          <div className="relative">
            <p className="text-xs uppercase tracking-widest text-lime-400">The future of commerce</p>
            <h2 className="mt-5 text-3xl font-bold md:text-6xl min-[1920px]:text-7xl">
              Intelligence starts <span className="text-purple-400 nc-text-glow-purple">here.</span>
            </h2>
            <p className="mt-5 text-zinc-400">Discover your next-generation commerce workspace.</p>
            <motion.button
              type="button"
              whileHover={reducedMotion ? undefined : { scale: 1.04 }}
              whileTap={reducedMotion ? undefined : { scale: 0.97 }}
              onClick={(event) => onGetStarted(event.currentTarget)}
              className="nc-btn nc-btn-primary mx-auto mt-8 flex items-center gap-3 px-8 py-4 font-semibold"
            >
              {isAuthenticated ? "Open AI workspace" : "Get Started"}
              <ArrowUpRight size={20} />
            </motion.button>
          </div>
        </div>
      </motion.section>
    </div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-10 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-purple-400">{eyebrow}</p>
      <h2 className="mt-4 text-3xl font-bold md:text-5xl min-[1920px]:text-6xl">{title}</h2>
      {description && (
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-zinc-400 md:text-base">
          {description}
        </p>
      )}
    </div>
  );
}