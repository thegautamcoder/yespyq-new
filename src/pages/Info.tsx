// About, Privacy and Terms. Every statement here must stay true of the site as it is built: update them when sign-in, the API or payments go live.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { siteSummary } from '../data';
import { CONTACT_EMAIL } from '../config';
import { Meta } from '../components/Meta';
import { Breadcrumb } from '../components/ui';
import { toast } from '../lib/store';
import { T } from '../lib/titles';
import './blog.css';

const Page = ({ id, title, lead, children }: { id: string; title: string; lead: string; children: ReactNode }) => (
  <div className="page narrow info-page"><Meta {...T.page[id]} /><Breadcrumb items={[{ label: title }]} /><h1>{title}</h1><p className="lead">{lead}</p>{children}
    <p className="info-links"><Link to="/about">About</Link><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link>{CONTACT_EMAIL && <Link to="/contact">Contact</Link>}</p></div>
);

export function About() {
  const s = siteSummary(); const exams = Object.values(s.exams).filter((e) => e.total > 0).length;
  return (
    <Page id="about" title="About YesPYQ" lead="YesPYQ helps you practise with questions that exams have already asked.">
      <h2>What is here</h2>
      <p>{s.total.toLocaleString('en-IN')} questions for {exams} exams and practice sets, sorted by exam, subject and chapter. Most are previous-year questions. Sets named “Practice” hold questions that do not name a past paper, so we do not call them PYQs.</p>
      <h2>How questions are checked</h2>
      <p>Every question goes through automatic checks before it appears: the text and maths must display properly, and the answer key must match the options. Questions that fail stay off the site.</p>
      <p>Most questions have a full solution. Where we do not have one, the question says “No solution available” and still shows its answer.</p>
      <p>These checks do not prove that every answer is right. If something looks wrong, compare it with your textbook or the official answer key.</p>
      <h2>What we are not</h2>
      <p>YesPYQ is independent. It is not run by, or linked to, any exam board, government body or testing agency. Exam names and logos belong to their owners and are used only to show which exam a question is for.</p>
      <h2>What it costs</h2>
      <p>Practising is free and needs no account.</p>
    </Page>
  );
}

export function Contact() {
  return (
    <Page id="contact" title="Contact" lead="Found a wrong answer, or need help? Write to us.">
      <p><a className="btn primary" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
      <h2>To report a question</h2>
      <p>Copy the address of the question page into your message and say what looks wrong. That is enough for us to find it.</p>
    </Page>
  );
}

export function Privacy() {
  const wipe = () => { if (!window.confirm('Delete everything YesPYQ has saved on this device? Your progress, tests, bookmarks and notes cannot be brought back.')) return; Object.keys(localStorage).filter((k) => k.startsWith('yespyq:')).forEach((k) => localStorage.removeItem(k)); toast('Everything saved on this device is deleted.'); setTimeout(() => window.location.assign('/'), 900); };
  return (
    <Page id="privacy" title="Privacy" lead="Your practice stays on your own device. Last updated 31 December 2026.">
      <h2>What is saved, and where</h2>
      <p>Your answers, scores, streak, bookmarks, notes, goals, chosen exam and question reports are saved in this browser, on this device. So is the name and email you type if you set up a profile. We do not receive any of it.</p>
      <p>Clearing your browser data deletes it, and it does not follow you to another device.</p>
      <h2>What other companies see</h2>
      <ul>
        <li><b>Hosting.</b> The site is served by GitHub Pages. Like any web host, GitHub sees your IP address and which page was asked for, and may keep that in its logs.</li>
        <li><b>Fonts.</b> Letter styles are loaded from Google Fonts, so Google sees your IP address when they load.</li>
      </ul>
      <h2>What we do not do</h2>
      <p>There are no adverts, no tracking cookies and no visitor analytics on YesPYQ today, and we do not sell data. If we add sign-in, payments or anything else that sends us your data, this page will be updated first.</p>
      <h2>Children</h2>
      <p>Many students here are under 18. You do not need to give a name, email or any other personal detail to practise.</p>
      <h2>Delete your data</h2>
      <p><button className="btn" onClick={wipe}>Delete everything on this device</button></p>
    </Page>
  );
}

export function Terms() {
  return (
    <Page id="terms" title="Terms of use" lead="The rules for using YesPYQ, in plain words. Last updated 31 December 2026.">
      <h2>Using the site</h2>
      <p>You may practise, take tests, and print or save papers for your own study or for teaching your own class, free of charge.</p>
      <h2>Please do not</h2>
      <ul><li>Copy the question bank, or a large part of it, by hand or with software.</li><li>Republish or sell questions, solutions or papers taken from the site.</li><li>Use the content to train AI models.</li><li>Disturb the site or try to break its security.</li></ul>
      <h2>No promise of accuracy</h2>
      <p>We check questions, but mistakes can remain in questions, answers, solutions, years and marking schemes. Always rely on the official notice and answer key for your exam. YesPYQ does not promise any score, rank or result.</p>
      <h2>Names and logos</h2>
      <p>YesPYQ is not linked to any exam body. Exam names and logos belong to their owners.</p>
      <h2>Changes</h2>
      <p>The site is provided as it is. We may change or remove parts of it, and may update these terms. The date above shows the latest version.</p>
    </Page>
  );
}
