import {
  IconArrowDown, IconArrowUp, IconArrowUpRight, IconBrandGithub,
  IconBrandLinkedin, IconBrandX, IconCheck, IconCopy, IconPlus,
} from "@tabler/icons-react";
import { Navigation } from "./components/Navigation";
import { text } from "./components/text";
import { email, profile } from "./profile";

const papers = [
  ["2022", "ResFi: WiFi-Enabled Device-Free Respiration Detection Based on Deep Learning", "9831898"],
  ["2021", "Road-Network-Based Fast Geolocalization", "9170807"],
];

const socials = [
  ["GitHub", IconBrandGithub, profile.sameAs[0]],
  ["LinkedIn", IconBrandLinkedin, profile.sameAs[2]],
  ["X", IconBrandX, profile.sameAs[1]],
] as const;

function Studio() {
  return (
    <section id="home" tabIndex={-1} aria-labelledby="name">
      <picture className="scene">
        <source media="(max-aspect-ratio: 4/5)" srcSet="/assets/studio-mobile.webp" width="941" height="1672" />
        <img id="portrait" src="/assets/studio.webp" alt="" width="1585" height="992" fetchPriority="high" />
      </picture>
      <canvas className="rain" aria-hidden />
      <div className="identity">
        <p className="role">{text("AI Engineer", "AI 工程师")}</p>
        <h1 id="name">Ja<span>xon</span> <em>Hu</em></h1>
        <p className="intro">
          {text(<>I build AI agents and <span>multimodal systems.</span></>,
            <>我专注于 AI 智能体与<span>多模态系统的研发。</span></>)}
        </p>
      </div>
      <nav className="hero-foot">
        <a href="#work">{text("Work", "工作")}</a>
        <a href="#about">{text("About", "关于我")}</a>
        <a className="down" href="#work">
          <IconArrowDown aria-hidden stroke={1.32} />
          <span className="sr-only">{text("Scroll to work", "向下查看工作")}</span>
        </a>
        <a href="#contact">{text("Get in touch", "联系我")}<IconArrowUpRight aria-hidden stroke={1.55} /></a>
      </nav>
      <div className="loading" role="status">
        <span className="waiting">{text("Loading studio…", "工作室加载中…")}</span>
        <span className="fallback">{text("Image unavailable", "画面暂时无法显示")}</span>
      </div>
    </section>
  );
}

function Work() {
  return (
    <section id="work" tabIndex={-1} aria-labelledby="work-title">
      <div className="chapter">
        <h2 id="work-title">{text("Work", "工作")}</h2>
        <span aria-hidden>01 — 02</span>
      </div>
      <article className="feature agents">
        <picture>
          <img src="/assets/agents.webp" width="1921" height="819" alt="" loading="lazy" decoding="async" />
        </picture>
        <div className="narrative">
          <small aria-hidden>01</small>
          <h3>{text(<><em>AI</em> Agents</>, <><em>AI</em> 智能体</>)}</h3>
          <p>{text("I build agents that plan a task, choose tools and check the results.",
            <>我让智能体拆解任务、选择工具，<br />再核对每一步的结果。</>)}</p>
        </div>
      </article>
      <article className="feature vision">
        <picture>
          <img src="/assets/vision.webp" width="1921" height="819" alt="" loading="lazy" decoding="async" />
        </picture>
        <div className="narrative">
          <small aria-hidden>02</small>
          <h3>{text(<>Multimodal <em>AI</em></>, <>多模态 <em>AI</em></>)}</h3>
          <p>{text("I test how models connect words to images. Can a model point to the red\u00a0umbrella it just described?",
            <>模型说它看见一把红伞。我会验证它<br />能否在画面中准确指出这把伞。</>)}</p>
        </div>
      </article>
    </section>
  );
}

const experience = [
  {
    name: text("ByteDance", "字节跳动"),
    title: text("Senior AI Engineer", "高级 AI 工程师"),
    detail: text("AI agents, tool use and vision-language understanding", "智能体、工具调用与图文理解"),
  },
  {
    name: text("Alibaba", "阿里巴巴"),
    title: text("Machine Learning Engineer", "机器学习工程师"),
    detail: text("International Digital Commerce Group · DAMO Academy", "国际数字商业集团 · 达摩院"),
  },
];

const education = [
  {
    name: text("Nanyang Technological University", "南洋理工大学"),
    title: text("MSc in Computer Control and Automation", "计算机控制与自动化硕士"),
  },
  {
    name: text("Southeast University", "东南大学"),
    title: text("BEng in Electrical Engineering and Automation", "电气工程及其自动化学士"),
  },
];

function About() {
  return (
    <section id="about" tabIndex={-1} aria-labelledby="about-title">
      <h2 id="about-title">{text("About", "关于我")}</h2>
      <div className="bio">
        <p>{text("I’m Jaxon. I studied engineering in Nanjing and Singapore. Today I build AI systems at ByteDance.",
          "我是 Jaxon。我在南京和新加坡学习工程，现在在字节跳动做 AI 研发。")}</p>
        <p>{text("When an agent makes a mistake, I want to know where it started. I trace the tools it called, what it saw and how it chose its next step. Then I turn that failure into a test I can run again.",
          "智能体出错时，我想知道它从哪一步开始走偏。我会回看它调用了哪些工具、看到了什么、怎样决定下一步，再把这次失败变成一个能反复验证的测试。")}</p>
      </div>
      <h3 id="experience">{text("Experience", "工作经历")}</h3>
      <div className="history">
        {experience.map(({ name, title, detail }, index) => (
          <div key={index}><h4>{name}</h4><p>{title}</p><small>{detail}</small></div>
        ))}
      </div>
      <h3 id="education">{text("Education", "教育经历")}</h3>
      <div className="history">
        {education.map(({ name, title }, index) => (
          <div key={index}><h4>{name}</h4><p>{title}</p></div>
        ))}
      </div>
      <details id="publications">
        <summary>{text("Publications", "学术论文")}<IconPlus aria-hidden stroke={1.4} /></summary>
        {papers.map(([year, title, id]) => (
          <a key={id} href={`https://ieeexplore.ieee.org/document/${id}`} target="_blank" rel="noreferrer noopener">
            <time>{year}</time><span>{title}</span><IconArrowUpRight aria-hidden stroke={1.4} />
          </a>
        ))}
      </details>
    </section>
  );
}

function Contact() {
  return (
    <section id="contact" tabIndex={-1} aria-labelledby="contact-title">
      <picture><img src="/assets/window.webp" width="1600" height="763" alt="" loading="lazy" /></picture>
      <div className="invitation">
        <h2 id="contact-title">{text(<>Let’s <em>talk</em></>, "聊聊吧")}</h2>
        <div className="email">
          <a href={`mailto:${email}`}>{email}</a>
          <button className="copy" disabled>
            <IconCopy stroke={1.5} aria-hidden /><IconCheck stroke={1.5} aria-hidden />
            <span className="sr-only">{text("Copy email", "复制邮箱")}</span>
          </button>
          <span role="status">
            <span className="copied">{text("Copied", "已复制")}</span>
            <span className="manual">{text("Address selected. Copy manually.", "已选中邮箱，请手动复制。")}</span>
          </span>
        </div>
        <nav>
          {socials.map(([name, Icon, link]) => (
            <a key={name} href={link} rel="noopener noreferrer" target="_blank">
              <Icon aria-hidden stroke={1.5} />
              <span className={name === "X" ? "sr-only" : undefined}>{name}</span>
              <IconArrowUpRight aria-hidden stroke={1.5} />
            </a>
          ))}
        </nav>
      </div>
      <footer>
        <span>{`© ${new Date().getUTCFullYear()} Jaxon Hu`}</span>
        <a href="#home">{text("Back to top", "回到顶部")}<IconArrowUp aria-hidden stroke={1.5} /></a>
      </footer>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <link rel="preload" as="image" href="/assets/studio-mobile.webp" media="(max-aspect-ratio: 4/5)" fetchPriority="high" />
      <link rel="preload" as="image" href="/assets/studio.webp" media="not all and (max-aspect-ratio: 4/5)" fetchPriority="high" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(profile) }} />
      <Navigation />
      <main id="content" tabIndex={-1}>
        <Studio />
        <Work />
        <About />
        <Contact />
      </main>
    </>
  );
}
