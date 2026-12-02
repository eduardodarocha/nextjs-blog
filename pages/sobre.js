import Head from "next/head";
import Image from "next/image";
import Layout from "../components/layout";
import {
  certifications,
  education,
  experience,
  headline,
  languages,
  summary,
} from "../lib/resume";
import {
  authorJsonLd,
  authorUrl,
  githubUrl,
  linkedInUrl,
  name,
  techStack,
} from "../lib/siteMeta";
import styles from "../styles/Home.module.css";

const description =
  "Sobre Eduardo Rocha, desenvolvedor de software focado em IA, autor deste blog sobre inteligência artificial, LLMs e agentes autônomos.";

const profileLinks = [
  { label: "LinkedIn", href: linkedInUrl },
  { label: "GitHub", href: githubUrl },
];

export default function Sobre() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      ...authorJsonLd,
      worksFor: { "@type": "Organization", name: experience[0].company },
      alumniOf: education.map(({ school }) => ({
        "@type": "EducationalOrganization",
        name: school,
      })),
      knowsAbout: techStack,
    },
  };

  return (
    <Layout title={`Sobre ${name}`} description={description} canonical={authorUrl} ogType="profile">
      <Head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </Head>

      <section className={styles.hero}>
        <div className={styles.avatarWrapper}>
          <Image
            priority
            src="/images/profile.png"
            className={styles.avatarInner}
            height={130}
            width={130}
            alt={name}
          />
          <span className={styles.statusIndicator} title="System Online" />
        </div>

        <h1 className={styles.heroTitle}>Sobre {name}</h1>

        <p className={styles.heroBio}>{headline}</p>

        <div className={styles.heroActions}>
          {profileLinks.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className={styles.heroButton}
              target="_blank"
              rel="me noopener noreferrer"
            >
              <span>{link.label}</span>
              <span style={{ fontSize: "0.75rem" }}>↗</span>
            </a>
          ))}
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>// PERFIL</h2>
        <div className={styles.prose}>
          {summary.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>// EXPERIÊNCIA</h2>
        <div className={styles.postGrid}>
          {experience.map((job) => (
            <article className={styles.resumeCard} key={`${job.company}-${job.period}`}>
              <div className={styles.cardHeader}>
                <span className={styles.cardCategory}>[ {job.company} ]</span>
                <span>{job.period}</span>
              </div>
              <h3 className={styles.cardTitle}>{job.role}</h3>
              {job.highlights && (
                <ul className={styles.resumeList}>
                  {job.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
              <p className={styles.resumeMeta}>{job.location}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>// FORMAÇÃO</h2>
        <div className={styles.postGrid}>
          {education.map((item) => (
            <article className={styles.resumeCard} key={item.school}>
              <div className={styles.cardHeader}>
                <span className={styles.cardCategory}>[ {item.school} ]</span>
                <span>{item.period}</span>
              </div>
              <h3 className={styles.cardTitle}>{item.course}</h3>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>// TECH_STACK</h2>
        <div className={styles.chipGrid}>
          {techStack.map((tech) => (
            <span className={styles.chip} key={tech}>
              {tech}
            </span>
          ))}
        </div>
      </section>

      {[
        { title: "CERTIFICAÇÕES", items: certifications },
        { title: "IDIOMAS", items: languages },
      ].map(({ title, items }) => (
        <section className={styles.section} key={title}>
          <h2 className={styles.sectionTitle}>// {title}</h2>
          <div className={styles.chipGrid}>
            {items.map((item) => (
              <span className={styles.chip} key={item}>
                {item}
              </span>
            ))}
          </div>
        </section>
      ))}
    </Layout>
  );
}
