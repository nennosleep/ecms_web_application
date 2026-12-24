import { Layout } from 'antd';
import { Link, Outlet } from 'react-router-dom';
import {
  MailOutlined,
  PhoneOutlined,
  EnvironmentOutlined,
} from '@ant-design/icons';
import PublicHeader from './PublicHeader';
import { PUBLIC_MENU } from '@/constants/routes';
import ecmsWordmark from '@/assets/ecms-logo.png';
import { useTranslation } from '@/hooks/useTranslation';

const publicStyles = String.raw`
:root {
  --ecms-ink: #182741;
  --ecms-ink-soft: #55627a;
  --ecms-cream: #f2f7fd;
  --ecms-cream-deep: #dfeafb;
  --ecms-surface: #ffffff;
  --ecms-sun: #a9d1ff;
  --ecms-coral: #1d4ed8;
  --ecms-coral-bright: #2563eb;
  --ecms-sky: #3b82f6;
  --ecms-line: #dbe7f5;
  --ecms-navy: #0e1b36;
  --ecms-navy-2: #16294d;
  --ecms-shadow: 0 22px 44px -28px rgba(14, 27, 54, 0.35);
  --ecms-font-body: 'Nunito', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  --ecms-font-display: 'Nunito', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
}

/* ------------------------------------------------------------------ */
/* Public chrome (header / footer / page ground)                      */
/* ------------------------------------------------------------------ */

.public-header {
  font-family: var(--ecms-font-body);
}

.public-header-nav a {
  font-weight: 700 !important;
  letter-spacing: -0.01em;
  white-space: nowrap;
}

.public-header-nav a:hover {
  color: var(--ecms-coral) !important;
  background: transparent !important;
  text-decoration: underline;
  text-underline-offset: 6px;
  text-decoration-thickness: 2px;
}

.public-header .language-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 40px;
  padding: 0 14px;
  border: 1px solid rgba(35, 38, 47, 0.22);
  border-radius: 14px;
  background: transparent;
  color: var(--ecms-ink);
  font-family: var(--ecms-font-body);
  font-size: 14.5px;
  font-weight: 700;
  box-shadow: none;
}

.public-header .language-switch:hover {
  border-color: var(--ecms-ink) !important;
  background: rgba(241, 246, 253, 0.7) !important;
  color: var(--ecms-ink) !important;
}

.public-header .language-switch .anticon {
  color: var(--ecms-ink-soft);
}

.public-footer {
  font-family: var(--ecms-font-body);
}

/* ------------------------------------------------------------------ */
/* Home page ground + typography                                      */
/* ------------------------------------------------------------------ */

.public-home {
  color: var(--ecms-ink);
  background: var(--ecms-cream);
  font-family: var(--ecms-font-body);
  accent-color: var(--ecms-coral);
  caret-color: var(--ecms-ink);
  scrollbar-color: #b6c6de var(--ecms-cream);
}

.public-home .ant-typography,
.public-home .ant-btn,
.public-home .ant-tag,
.public-home .ant-input {
  font-family: var(--ecms-font-body);
}

.public-home h1,
.public-home h2,
.public-home h3,
.public-home h4,
.public-home .ant-typography h1,
.public-home .ant-typography h2,
.public-home .ant-typography h3,
.public-home .ant-typography h4 {
  font-family: var(--ecms-font-display);
  color: var(--ecms-ink);
}

.public-home .ant-typography-secondary {
  color: var(--ecms-ink-soft) !important;
}

.public-home ::selection {
  background: var(--ecms-sun);
  color: var(--ecms-ink);
}

.public-home a:focus-visible,
.public-home .ant-btn:focus-visible,
.public-header a:focus-visible,
.public-header .ant-btn:focus-visible {
  outline: 2px solid var(--ecms-coral-bright);
  outline-offset: 3px;
}

.public-home .ant-btn-primary {
  background: var(--ecms-ink);
  border-color: var(--ecms-ink);
  box-shadow: none;
  font-weight: 700;
}

.public-home .ant-btn-primary:not(:disabled):hover {
  background: #353a46 !important;
  border-color: #353a46 !important;
}

/* ------------------------------------------------------------------ */
/* Home stage (hero collage)                                          */
/* ------------------------------------------------------------------ */

.home-stage {
  position: relative;
  margin: 20px 24px 0;
  padding: 60px 56px 58px;
  border-radius: 36px;
  background: #14234b;
  overflow: hidden;
}

.home-stage::after {
  content: '';
  position: absolute;
  right: -140px;
  bottom: -200px;
  width: 480px;
  height: 480px;
  border-radius: 50%;
  border: 2px dashed rgba(219, 234, 254, 0.24);
  pointer-events: none;
}

.home-stage-inner {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  align-items: center;
  gap: 52px;
  max-width: 1200px;
  margin: 0 auto;
}

h1.stage-title {
  margin: 0 !important;
  color: #ffffff !important;
  font-family: var(--ecms-font-display);
  font-size: clamp(42px, 4.8vw, 66px);
  font-weight: 700;
  line-height: 1.03;
  letter-spacing: -0.035em;
}

.stage-title-mark {
  display: inline-block;
  color: #93c5fd;
  box-shadow: inset 0 -0.3em 0 rgba(96, 165, 250, 0.2);
}

.stage-lead {
  max-width: 54ch;
  margin: 22px 0 0 !important;
  color: #e2ecff !important;
  font-size: 17px;
  line-height: 1.75;
}

.stage-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  margin-top: 30px;
}

.stage-actions .ant-btn {
  height: 52px;
  padding: 0 26px;
  border-radius: 14px;
  font-size: 16px;
  font-weight: 800;
}

.public-home .stage-cta-primary {
  box-shadow: 0 16px 30px -16px rgba(35, 38, 47, 0.5);
}

.stage-lookup-link {
  margin-top: 20px;
  padding: 0;
  color: #dbeafe !important;
  font-size: 14.5px;
  font-weight: 800;
}

.stage-lookup-link:hover {
  color: #93c5fd !important;
}

.stage-lookup-link .anticon {
  transition: transform 0.25s ease;
}

.stage-lookup-link:hover .anticon {
  transform: translateX(4px);
}

.stage-facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 26px;
  margin: 30px 0 0;
  padding: 22px 0 0;
  border-top: 1px solid rgba(219, 234, 254, 0.28);
  list-style: none;
}

.stage-facts li {
  display: block;
  color: #e2ecff;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.5;
}

.stage-visual {
  position: relative;
  min-height: 540px;
}

.stage-halo {
  position: absolute;
  top: 4%;
  right: 2%;
  width: 82%;
  aspect-ratio: 1;
  border-radius: 50%;
  border: 2px dashed rgba(219, 234, 254, 0.32);
  transform: rotate(-8deg);
}

.stage-photo {
  position: absolute;
  inset: 34px 30px 30px 26px;
  padding: 12px;
  border-radius: 30px;
  background: var(--ecms-surface);
  box-shadow: 18px 26px 60px -30px rgba(35, 38, 47, 0.5);
  transform: rotate(-2.2deg);
}

.stage-photo::before {
  content: '';
  position: absolute;
  top: -12px;
  left: 50%;
  width: 96px;
  height: 24px;
  background: rgba(239, 246, 255, 0.9);
  border: 1px solid rgba(219, 234, 254, 0.5);
  border-radius: 4px;
  transform: translateX(-50%) rotate(2.5deg);
}

.stage-photo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 20px;
}

.stage-sticker {
  position: absolute;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 11px 16px;
  border-radius: 14px;
  background: var(--ecms-surface);
  box-shadow: 0 18px 34px -20px rgba(35, 38, 47, 0.55);
  color: var(--ecms-ink);
  font-size: 13.5px;
  font-weight: 800;
  white-space: nowrap;
}

.stage-sticker--test {
  top: 0;
  right: -4px;
  transform: rotate(2deg);
}

.stage-sticker--level {
  left: -6px;
  bottom: 22px;
  gap: 8px;
  background: var(--ecms-ink);
  color: var(--ecms-cream);
  font-family: var(--ecms-font-display);
  font-size: 15px;
  transform: rotate(-2deg);
}

/* ------------------------------------------------------------------ */
/* Marquee ticker                                                     */
/* ------------------------------------------------------------------ */

.home-ticker {
  margin-top: 30px;
  padding: 13px 0;
  background: var(--ecms-ink);
  color: rgba(239, 246, 255, 0.85);
  overflow: hidden;
}

.home-ticker-track {
  display: flex;
  width: max-content;
  animation: home-ticker-scroll 28s linear infinite;
}

.home-ticker-group {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.home-ticker-item {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding-right: 46px;
  font-size: 12.5px;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  white-space: nowrap;
}

.home-ticker-star {
  width: 14px;
  height: 14px;
  flex: 0 0 auto;
  fill: #f5c451;
}

@keyframes home-ticker-scroll {
  from {
    transform: translate3d(0, 0, 0);
  }

  to {
    transform: translate3d(-50%, 0, 0);
  }
}

/* ------------------------------------------------------------------ */
/* Open classes (ticket passes)                                       */
/* ------------------------------------------------------------------ */

.class-section {
  max-width: 1248px;
  margin: 0 auto;
  padding: 92px 24px 20px;
}

.class-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 20px;
  margin-bottom: 42px;
}

h2.class-title {
  margin: 0 !important;
  font-size: clamp(30px, 3.4vw, 44px);
  letter-spacing: -0.025em;
}

.class-lead {
  max-width: 560px;
  margin: 12px 0 0 !important;
  color: var(--ecms-ink-soft) !important;
  font-size: 16px;
  line-height: 1.7;
}

.class-all-link {
  color: var(--ecms-ink) !important;
  font-size: 15px;
  font-weight: 800;
}

.class-all-link:hover {
  color: var(--ecms-coral) !important;
}

.class-empty {
  border: 1px dashed rgba(35, 38, 47, 0.24) !important;
  border-radius: 24px !important;
  background: rgba(255, 255, 255, 0.6) !important;
  box-shadow: none !important;
}

.class-empty .ant-card-body {
  padding: 44px 30px;
  text-align: center;
}

.class-rail {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 26px;
}

.class-pass {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--ecms-line);
  border-radius: 26px;
  background: var(--ecms-surface);
  overflow: hidden;
  box-shadow: 0 18px 40px -34px rgba(35, 38, 47, 0.45);
  transition: transform 0.3s cubic-bezier(0.2, 0.7, 0.3, 1), box-shadow 0.3s ease;
}

.class-pass:hover {
  transform: translateY(-7px);
  box-shadow: 0 30px 46px -30px rgba(35, 38, 47, 0.38);
}

.class-pass-link {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  color: inherit;
  text-decoration: none;
}

.class-pass-link:focus-visible {
  outline: none;
  box-shadow: inset 0 0 0 3px #1d4ed8;
}

.class-pass-media {
  position: relative;
  aspect-ratio: 16 / 10;
  background: var(--ecms-cream-deep);
  overflow: hidden;
}

.class-pass-media img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.5s cubic-bezier(0.2, 0.7, 0.3, 1);
}

.class-pass:hover .class-pass-media img {
  transform: scale(1.045);
}

.class-pass-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  background: #1e40af !important;
  color: #ffffff !important;
  font-family: var(--ecms-font-display);
  font-size: 24px;
  font-weight: 800;
  letter-spacing: 0.14em;
}

.class-pass-type {
  position: absolute;
  top: 14px;
  left: 14px;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.class-pass-type--offline {
  background: #1e40af;
  color: #ffffff;
}

.class-pass-type--online {
  background: #6d28d9;
  color: #ffffff;
}

.class-pass-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 22px 24px 24px;
}

.class-pass-cat {
  color: var(--ecms-coral);
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

h3.class-pass-title {
  margin: 8px 0 0 !important;
  font-size: 21px;
  line-height: 1.3;
  letter-spacing: -0.015em;
}

.class-pass-desc {
  margin: 8px 0 0 !important;
  color: var(--ecms-ink-soft) !important;
  font-size: 14px;
  line-height: 1.6;
}

.class-pass-foot {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: auto;
  padding-top: 18px;
}

.class-pass-seats {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  padding: 4px 10px;
  border-radius: 999px;
  background: #eff6ff;
  color: #1e40af;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.3;
}

.class-pass-seats.is-full {
  background: #fef2f2;
  color: #b91c1c;
}

.class-pass-price {
  display: flex;
  align-items: baseline;
  gap: 9px;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.class-pass-price span {
  color: #c62828;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0;
  text-transform: none;
}

.class-pass-price > span:first-child {
  color: #182741;
}

.class-pass-price strong {
  color: #7c2d12;
  font-family: var(--ecms-font-display);
  font-size: clamp(22px, 2vw, 27px);
  font-weight: 800;
  line-height: 1.1;
}

.class-pass-price strong,
.class-pass-price strong > span {
  color: #c62828 !important;
  font-size: 20px !important;
  font-weight: 600 !important;
  line-height: 1.1;
}

.class-pass-old-price,
.class-pass-old-price span {
  color: #69758a !important;
  font-size: 14px !important;
  font-weight: 400 !important;
  white-space: nowrap;
}

.class-pass-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  padding: 0 24px 24px;
}

.class-pass-actions .ant-btn {
  width: 100%;
  height: 44px;
  border-radius: 11px;
  font-size: 13.5px;
  font-weight: 700;
}

.class-pass-actions .btn-ink {
  border-color: transparent !important;
  background: #1e40af !important;
  color: #ffffff !important;
  transition: background-color 180ms ease, border-color 180ms ease, color 180ms ease;
}

.public-home .class-pass-actions .ant-btn.btn-ink.ant-btn-primary:not(:disabled):hover {
  border-color: #1d4ed8 !important;
  background: #1d4ed8 !important;
  color: #ffffff !important;
}

/* ------------------------------------------------------------------ */
/* Course cards                                                       */
/* ------------------------------------------------------------------ */

.course-card {
  height: 100%;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--ecms-line) !important;
  border-radius: 22px !important;
  background: var(--ecms-surface);
  overflow: hidden;
  box-shadow: none !important;
  transition: transform 0.28s cubic-bezier(0.2, 0.7, 0.3, 1), box-shadow 0.28s ease;
}

.course-card:hover {
  transform: translateY(-6px);
  box-shadow: var(--ecms-shadow) !important;
}

.course-card .ant-card-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 20px 22px 22px;
}

.course-cover {
  display: block;
  width: 100%;
  height: 184px;
  object-fit: cover;
  cursor: pointer;
}

.course-cover-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 184px;
  background: var(--ecms-cream-deep);
  color: var(--ecms-coral);
  font-size: 46px;
  cursor: pointer;
}

.course-tag {
  margin-inline-end: 0;
  padding: 1px 11px;
  border: none !important;
  border-radius: 999px !important;
  font-size: 12px;
  font-weight: 700;
}

.course-title {
  margin: 0 0 8px !important;
  min-height: 48px;
  font-size: 17.5px !important;
  line-height: 1.4;
  cursor: pointer;
}

.course-title:hover {
  color: var(--ecms-coral);
}

.course-desc {
  min-height: 40px;
  margin-bottom: 16px !important;
  font-size: 13.5px;
}

.course-footer {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: auto;
  padding-top: 14px;
  border-top: 1px solid var(--ecms-line);
}

.course-price {
  color: var(--ecms-coral) !important;
  font-family: var(--ecms-font-display);
  font-size: 20px;
  font-weight: 700;
}

.btn-soft {
  border: 1px solid var(--ecms-line) !important;
  border-radius: 10px;
  background: #f8fbff;
  color: var(--ecms-ink);
  font-weight: 700;
}

.btn-soft:hover {
  border-color: var(--ecms-ink) !important;
  color: var(--ecms-ink) !important;
  background: var(--ecms-surface) !important;
}

.btn-outline {
  border: 1px solid rgba(35, 38, 47, 0.55) !important;
  border-radius: 10px;
  color: var(--ecms-ink);
  font-weight: 700;
  background: transparent;
}

.btn-outline:hover {
  border-color: var(--ecms-ink) !important;
  color: var(--ecms-ink) !important;
  background: var(--ecms-cream) !important;
}

.btn-ink {
  border-radius: 10px;
  font-weight: 700;
}

/* ------------------------------------------------------------------ */
/* Placement route                                                    */
/* ------------------------------------------------------------------ */

.route-section {
  margin-top: 84px;
  padding: 92px 24px 84px;
  background: var(--ecms-cream-deep);
}

.route-inner {
  max-width: 1160px;
  margin: 0 auto;
}

.route-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 28px;
  margin-bottom: 58px;
}

h2.route-title {
  margin: 0 !important;
  font-size: clamp(30px, 3.4vw, 44px);
  letter-spacing: -0.025em;
}

.route-lead {
  max-width: 620px;
  margin: 12px 0 0 !important;
  color: #4a4f5c !important;
  font-size: 16px;
  line-height: 1.7;
}

.route-cta {
  height: 54px;
  padding: 0 26px;
  border-radius: 14px;
  font-size: 15.5px;
  font-weight: 800;
  box-shadow: 0 16px 30px -18px rgba(35, 38, 47, 0.55);
}

.route-cta-note {
  margin-left: 10px;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--ecms-sun);
  color: var(--ecms-ink);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.route-track {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin: 0;
  padding: 0;
  list-style: none;
}

.route-stop {
  position: relative;
  padding-right: 40px;
}

.route-stop + .route-stop {
  padding-left: 34px;
}

.route-stop + .route-stop::before {
  content: '';
  position: absolute;
  top: 25px;
  left: -8px;
  width: 32px;
  border-top: 2px dashed rgba(35, 38, 47, 0.28);
}

.route-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: var(--ecms-ink);
  color: var(--ecms-cream);
  font-family: var(--ecms-font-display);
  font-size: 20px;
  font-weight: 700;
}

.route-stop:nth-child(2) .route-index {
  background: var(--ecms-coral);
}

.route-stop:nth-child(3) .route-index {
  background: var(--ecms-sun);
  color: var(--ecms-ink);
}

.route-stop-title {
  display: block;
  margin-top: 18px;
  color: var(--ecms-ink);
  font-size: 16.5px;
  line-height: 1.4;
}

.route-stop-desc {
  margin: 8px 0 0 !important;
  color: #4a4f5c !important;
  font-size: 14.5px;
  line-height: 1.65;
}

/* ------------------------------------------------------------------ */
/* Level staircase                                                    */
/* ------------------------------------------------------------------ */

.levels-section {
  padding: 96px 24px;
}

.levels-inner {
  display: grid;
  grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
  align-items: center;
  gap: 64px;
  max-width: 1160px;
  margin: 0 auto;
}

h2.levels-title {
  margin: 0 !important;
  font-size: clamp(30px, 3.2vw, 42px);
  letter-spacing: -0.025em;
}

.levels-lead {
  max-width: 420px;
  margin: 14px 0 0 !important;
  color: var(--ecms-ink-soft) !important;
  font-size: 16px;
  line-height: 1.7;
}

.levels-stairs {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.level-step {
  width: 88%;
  margin-left: auto;
  padding: 22px 26px;
  border: 1px solid var(--ecms-line);
  border-radius: 22px;
  background: var(--ecms-surface);
  box-shadow: 0 20px 36px -32px rgba(35, 38, 47, 0.5);
}

.level-step:nth-child(1) {
  width: 100%;
  background: #e8f0fb;
  border-color: #cfe0f4;
}

.level-step:nth-child(2) {
  width: 94%;
  background: #e8f0fb;
  border-color: #cfe0f4;
}

.level-step:nth-child(3) {
  background: #e8f0fb;
  border-color: #cfe0f4;
}

.level-step:nth-child(1) {
  background: #d8f0e3;
  border-color: #9ccfb2;
}

.level-step:nth-child(2) {
  background: #fce7b2;
  border-color: #e6c56c;
}

.level-step:nth-child(3) {
  background: #e2d9ff;
  border-color: #b4a0f0;
}

.level-step-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.level-band {
  color: var(--ecms-ink);
  font-family: var(--ecms-font-display);
  font-size: 21px;
  font-weight: 700;
}

.level-tag {
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.72);
  color: #3d424e;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  white-space: nowrap;
}

.level-name {
  display: block;
  margin-top: 6px;
  color: var(--ecms-ink);
  font-size: 15px;
}

.level-desc {
  margin: 6px 0 0 !important;
  color: var(--ecms-ink-soft) !important;
  font-size: 13.5px;
  line-height: 1.6;
}

/* ------------------------------------------------------------------ */
/* Status lookup                                                      */
/* ------------------------------------------------------------------ */

.home-lookup {
  max-width: 1040px;
  margin: 0 auto;
  padding: 24px 24px 96px;
  scroll-margin-top: 96px;
}

.home-lookup > .ant-card {
  border: 1px solid var(--ecms-line) !important;
  border-radius: 30px !important;
  background: var(--ecms-surface) !important;
  box-shadow: 0 36px 70px -46px rgba(35, 38, 47, 0.4) !important;
}

.home-lookup > .ant-card > .ant-card-body {
  padding: 46px 44px;
}

.home-lookup .ant-card-body > div:first-child .ant-tag {
  display: none;
}

.home-lookup h3.ant-typography {
  font-family: var(--ecms-font-display) !important;
  font-size: clamp(24px, 2.6vw, 30px);
  letter-spacing: -0.02em;
}

.home-lookup .ant-input-affix-wrapper {
  height: 48px;
  border-radius: 14px !important;
  border-color: rgba(35, 38, 47, 0.22) !important;
  background: #f8fbff;
}

.home-lookup .ant-input-affix-wrapper-focused {
  border-color: var(--ecms-ink) !important;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.32) !important;
}

.public-home .home-lookup .ant-btn-primary {
  height: 48px;
  padding: 0 26px;
  border-radius: 0 14px 14px 0;
  background: var(--ecms-sun);
  border-color: var(--ecms-sun);
  color: var(--ecms-ink);
}

.public-home .home-lookup .ant-btn-primary:not(:disabled):hover {
  background: #a8cffc !important;
  border-color: #a8cffc !important;
  color: var(--ecms-ink) !important;
}

.home-lookup .ant-card .ant-card {
  border: none !important;
  border-radius: 16px !important;
  box-shadow: none !important;
}

/* ------------------------------------------------------------------ */
/* Why ECMS (notes wall)                                              */
/* ------------------------------------------------------------------ */

.wall-section {
  padding: 96px 24px 110px;
  background: var(--ecms-ink);
}

.wall-inner {
  max-width: 1160px;
  margin: 0 auto;
}

.wall-head {
  max-width: 620px;
  margin-bottom: 58px;
}

h2.wall-title {
  margin: 0 !important;
  color: var(--ecms-cream) !important;
  font-size: clamp(30px, 3.4vw, 44px);
  letter-spacing: -0.025em;
}

.wall-lead {
  margin: 14px 0 0 !important;
  color: rgba(239, 246, 255, 0.75) !important;
  font-size: 16px;
  line-height: 1.7;
}

.wall-notes {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  align-items: stretch;
  gap: 20px;
}

.wall-note {
  position: relative;
  padding: 28px 24px 24px;
  border-radius: 18px;
  background: var(--ecms-cream);
  color: var(--ecms-ink);
  box-shadow: 0 28px 44px -30px rgba(0, 0, 0, 0.6);
}

.wall-note::before {
  content: '';
  position: absolute;
  top: -10px;
  left: 26px;
  width: 64px;
  height: 20px;
  border-radius: 3px;
  background: rgba(239, 246, 255, 0.6);
  border: 1px solid rgba(35, 38, 47, 0.12);
  transform: rotate(-3deg);
}

.wall-note--2 {
  background: #eaf1ff;
  transform: translateY(16px) rotate(1.2deg);
}

.wall-note--3 {
  background: var(--ecms-sun);
  transform: rotate(-1deg);
}

.wall-note--4 {
  grid-column: auto;
  background: #1e3a8a;
  color: var(--ecms-cream);
  transform: translateY(12px) rotate(0.8deg);
}

h3.wall-note-title {
  margin: 0 !important;
  color: inherit !important;
  font-size: 20px;
  line-height: 1.35;
  letter-spacing: -0.015em;
}

.wall-note-desc {
  margin: 10px 0 0 !important;
  color: rgba(35, 38, 47, 0.7) !important;
  font-size: 14.5px;
  line-height: 1.65;
}

.wall-note--4 .wall-note-desc {
  color: rgba(239, 246, 255, 0.9) !important;
}

/* ------------------------------------------------------------------ */
/* Student gate                                                       */
/* ------------------------------------------------------------------ */

.stage-facts li {
  position: relative;
  padding-left: 16px;
}

.stage-facts li::before {
  position: absolute;
  top: 0.63em;
  left: 0;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #f5c451;
  content: '';
}

.gate {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 34px;
  max-width: 1160px;
  margin: 0 auto;
  padding: 54px 48px;
  border-radius: 32px;
  background: var(--ecms-sun);
}

.gate-copy {
  max-width: 560px;
}

h2.gate-title {
  margin: 0 !important;
  color: var(--ecms-ink) !important;
  font-size: clamp(28px, 3vw, 38px);
  letter-spacing: -0.025em;
}

.gate-lead {
  margin: 12px 0 0 !important;
  color: rgba(35, 38, 47, 0.86) !important;
  font-size: 15.5px;
  line-height: 1.7;
}

.gate-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.gate-actions .ant-btn {
  height: 50px;
  padding: 0 26px;
  border-radius: 13px;
  font-size: 15px;
  font-weight: 800;
}

.public-home .gate-login.ant-btn-primary {
  background: var(--ecms-ink);
  border-color: var(--ecms-ink);
  color: var(--ecms-cream);
}

.public-home .gate-login.ant-btn-primary:not(:disabled):hover {
  background: #353a46 !important;
  border-color: #353a46 !important;
}

.gate-contact {
  background: transparent;
  border: 1px solid rgba(35, 38, 47, 0.55) !important;
  color: var(--ecms-ink) !important;
}

.gate-contact:hover {
  background: rgba(239, 246, 255, 0.35) !important;
  border-color: var(--ecms-ink) !important;
  color: var(--ecms-ink) !important;
}

/* ------------------------------------------------------------------ */

.public-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 56px 24px 96px;
  color: var(--ecms-ink);
  font-family: var(--ecms-font-body);
}

.public-page--narrow {
  max-width: 1020px;
}

.public-page .ant-typography {
  font-family: var(--ecms-font-body);
}

.public-page h1.ant-typography,
.public-page h2.ant-typography,
.public-page h3.ant-typography,
.public-page h4.ant-typography {
  font-family: var(--ecms-font-display);
  color: var(--ecms-ink);
}

.public-page .ant-typography-secondary {
  color: var(--ecms-ink-soft) !important;
}

.public-page ::selection {
  background: var(--ecms-sun);
  color: var(--ecms-ink);
}

.public-page .ant-btn-primary {
  background: var(--ecms-ink);
  border-color: var(--ecms-ink);
  box-shadow: none;
  font-weight: 700;
}

.public-page .ant-btn-primary:not(:disabled):hover {
  background: #353a46 !important;
  border-color: #353a46 !important;
}

.public-page-head {
  max-width: 720px;
  margin: 0 auto 48px;
  text-align: center;
}

.public-page-title {
  margin: 0 0 14px !important;
  font-size: clamp(30px, 3.4vw, 44px);
  letter-spacing: -0.02em;
}

.public-page-lead {
  margin: 0 !important;
  font-size: 16.5px;
  line-height: 1.7;
}

.surface-card {
  border: 1px solid var(--ecms-line) !important;
  border-radius: 22px !important;
  background: var(--ecms-surface);
  box-shadow: none !important;
}

.surface-card .ant-card-head {
  border-bottom: 1px solid var(--ecms-line);
  padding-inline: 24px;
}

.surface-card .ant-card-body {
  padding: 24px;
}

/* About -------------------------------------------------------------- */

.about-hero {
  padding: 56px 52px;
  border-radius: 32px;
  background: #e8f1ff;
}

.about-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-top: 40px;
}

.about-stat {
  padding: 24px;
  border-radius: 20px;
  background: var(--ecms-surface);
}

.about-stat strong {
  display: block;
  font-family: var(--ecms-font-display);
  font-size: 34px;
  font-weight: 700;
  line-height: 1.1;
  color: var(--ecms-coral);
}

.about-stat span {
  display: block;
  margin-top: 4px;
  color: var(--ecms-ink-soft);
  font-size: 14px;
  font-weight: 700;
}

.about-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 32px;
}

.about-actions .ant-btn {
  height: 48px;
  padding: 0 24px;
  border-radius: 12px;
  font-weight: 700;
}

/* Contact ------------------------------------------------------------ */

.contact-form-card {
  border-radius: 24px !important;
}

.contact-form-card .ant-card-head {
  padding-block: 16px;
}

.contact-form-card .ant-card-head-title {
  padding-block: 4px;
  white-space: normal;
}

.contact-tile {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border-radius: 14px;
  font-size: 19px;
  background: #e8f1ff;
  color: #1d4ed8;
}

.contact-label {
  display: block;
  color: var(--ecms-ink-soft);
  font-size: 13px;
  font-weight: 600;
}

.contact-value {
  color: var(--ecms-ink);
  font-size: 16px;
  font-weight: 800;
}

.contact-value--accent {
  color: var(--ecms-coral);
}

.contact-note {
  background: var(--ecms-cream) !important;
}

.contact-note ul {
  padding-left: 20px;
  margin: 0;
  color: var(--ecms-ink-soft);
  font-size: 13.5px;
  line-height: 1.9;
}

/* Pricing ------------------------------------------------------------ */

.pricing-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  position: relative;
  border: 1px solid var(--ecms-line) !important;
  border-radius: 24px !important;
  background: var(--ecms-surface);
  box-shadow: none !important;
  transition: transform 0.28s cubic-bezier(0.2, 0.7, 0.3, 1), box-shadow 0.28s ease;
}

.pricing-card:hover {
  transform: translateY(-6px);
  box-shadow: var(--ecms-shadow) !important;
}

.pricing-card--featured {
  border: 2px solid var(--ecms-coral) !important;
}

.pricing-card .ant-card-body {
  display: flex;
  flex-direction: column;
  flex: 1;
}

.pricing-badge {
  position: absolute;
  top: 16px;
  right: 16px;
  padding: 3px 12px;
  border-radius: 999px;
  background: var(--ecms-sun);
  color: var(--ecms-ink);
  font-size: 12px;
  font-weight: 800;
}

.pricing-name {
  margin-top: 8px !important;
  text-align: center;
  color: var(--ecms-ink) !important;
}

.pricing-card--featured .pricing-name {
  margin-top: 26px !important;
}

.pricing-price {
  margin: 16px 0;
  text-align: center;
  font-family: var(--ecms-font-display);
  font-size: 36px;
  font-weight: 700;
  line-height: 1.1;
  color: var(--ecms-coral);
}

.pricing-unit {
  font-family: var(--ecms-font-body);
  font-size: 14px;
  font-weight: 600;
  color: var(--ecms-ink-soft);
}

.pricing-features {
  flex: 1;
  list-style: none;
  padding: 0;
  margin: 24px 0;
}

.pricing-feature {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px 0;
  font-size: 14.5px;
  font-weight: 600;
  color: var(--ecms-ink);
}

.pricing-check {
  margin-top: 4px;
  color: var(--ecms-coral);
}

.pricing-cta {
  height: 48px;
  border-radius: 12px;
  font-weight: 700;
}

.pricing-cta--primary {
  background: var(--ecms-ink);
  border-color: var(--ecms-ink);
  color: var(--ecms-cream);
}

.pricing-cta--primary:hover {
  background: #353a46 !important;
  border-color: #353a46 !important;
  color: var(--ecms-cream) !important;
}

.pricing-cta--ghost {
  border: 1.5px solid rgba(35, 38, 47, 0.4) !important;
  background: transparent;
  color: var(--ecms-ink);
}

.pricing-cta--ghost:hover {
  border-color: var(--ecms-ink) !important;
  color: var(--ecms-ink) !important;
  background: var(--ecms-cream) !important;
}

/* Course catalog ----------------------------------------------------- */

.catalog-filter {
  margin-bottom: 32px;
  border-radius: 20px !important;
  border: 1px solid var(--ecms-line) !important;
  background: var(--ecms-surface);
  box-shadow: none !important;
}

.catalog-filter .ant-card-body {
  padding: 16px 24px;
}

.catalog-filter .ant-radio-button-wrapper {
  border-color: var(--ecms-line);
  background: #f8fbff;
  color: var(--ecms-ink);
  font-weight: 700;
}

.catalog-filter .ant-radio-button-wrapper:hover {
  color: var(--ecms-coral);
}

.catalog-filter .ant-radio-button-wrapper-checked {
  background: var(--ecms-ink) !important;
  border-color: var(--ecms-ink) !important;
  color: var(--ecms-cream) !important;
  box-shadow: none !important;
}

.catalog-filter .ant-radio-button-wrapper-checked::before {
  background: var(--ecms-ink) !important;
}

.course-owned-tag {
  margin: 0;
  padding: 4px 10px;
  border-radius: 999px;
  font-weight: 700;
  text-align: center;
  line-height: 24px;
}

/* Course detail ------------------------------------------------------ */

.course-detail-page {
  min-height: 100vh;
  padding-bottom: 80px;
  background: var(--ecms-cream);
  font-family: var(--ecms-font-body);
  color: var(--ecms-ink);
}

.course-detail-page .ant-typography {
  font-family: var(--ecms-font-body);
}

.course-detail-page h1.ant-typography,
.course-detail-page h2.ant-typography,
.course-detail-page h3.ant-typography,
.course-detail-page h4.ant-typography,
.course-detail-page h5.ant-typography {
  font-family: var(--ecms-font-display);
  color: var(--ecms-ink);
}
.course-detail-page .ant-typography-secondary {
  color: var(--ecms-ink-soft) !important;
}

.course-detail-hero {
  margin: 16px 24px 0;
  padding: 40px 48px 56px;
  border-radius: 32px;
  background: #e8f1ff;
}

.course-detail-hero .ant-breadcrumb a,
.course-detail-hero .ant-breadcrumb-link {
  color: var(--ecms-ink-soft);
}

.course-detail-hero .ant-breadcrumb-separator {
  color: var(--ecms-ink-soft);
  opacity: 0.6;
}

.course-detail-title {
  margin: 0 0 16px !important;
  font-size: clamp(26px, 4vw, 38px);
  font-weight: 700 !important;
  line-height: 1.2;
  letter-spacing: -0.02em;
  color: var(--ecms-ink) !important;
}

.course-detail-lead {
  max-width: 760px;
  margin-bottom: 26px !important;
  color: #4d5360 !important;
  font-size: 16px;
  line-height: 1.7;
}

.course-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 26px;
  color: var(--ecms-ink);
  font-size: 14px;
  font-weight: 600;
}

.course-meta .anticon {
  margin-right: 6px;
  color: var(--ecms-coral);
  font-size: 15px;
}

.course-meta strong {
  font-weight: 800;
}

.course-detail-body {
  position: relative;
  max-width: 1200px;
  margin: -32px auto 0;
  padding: 0 24px;
}

.course-detail-body .ant-tabs-ink-bar {
  background: var(--ecms-coral);
}

.course-detail-body .ant-tabs-tab:hover .ant-tabs-tab-btn {
  color: var(--ecms-coral);
}

.course-detail-body .ant-tabs-tab-active .ant-tabs-tab-btn {
  color: var(--ecms-ink);
}

.detail-card {
  margin-bottom: 32px;
  border-radius: 24px !important;
  border: 1px solid var(--ecms-line) !important;
  box-shadow: none !important;
}

.detail-card .ant-card-body {
  padding: 28px;
}

.process-card {
  border: 1px solid transparent !important;
  border-radius: 18px !important;
  background: #e8f1ff;
  box-shadow: none !important;
}

.process-step-title {
  margin: 0 !important;
  color: var(--ecms-ink) !important;
}

.process-card .ant-typography {
  margin: 6px 0 0 !important;
  color: #4a4f5c !important;
  font-size: 14px;
  line-height: 1.7;
}

.checkout-card {
  margin-bottom: 24px;
  border-radius: 24px !important;
  border: 1px solid var(--ecms-line) !important;
  background: var(--ecms-cream-deep);
  box-shadow: none !important;
}

.checkout-price {
  font-family: var(--ecms-font-display);
  font-size: 30px;
  font-weight: 700;
  color: var(--ecms-coral);
}

.checkout-card .ant-btn-primary {
  background: var(--ecms-ink) !important;
  border-color: var(--ecms-ink) !important;
  color: var(--ecms-cream);
  box-shadow: none !important;
}

.checkout-card .ant-btn-primary:disabled {
  background: #c2ced3 !important;
  border-color: #c2ced3 !important;
  color: #5b6770 !important;
}

.detail-sidebar-card {
  overflow: hidden;
  border-radius: 24px !important;
  border: 1px solid var(--ecms-line) !important;
  box-shadow: var(--ecms-shadow) !important;
}

.detail-price {
  font-family: var(--ecms-font-display);
  font-size: 34px;
  font-weight: 700;
  color: var(--ecms-coral);
}

.detail-sidebar-card .ant-btn-primary {
  background: var(--ecms-ink) !important;
  border-color: var(--ecms-ink) !important;
  color: var(--ecms-cream);
  box-shadow: none !important;
}

.detail-sidebar-card .ant-btn-primary:disabled {
  background: #c2ced3 !important;
  border-color: #c2ced3 !important;
  color: #5b6770 !important;
}

.detail-btn-outline {
  height: 48px;
  border: 1.5px solid rgba(35, 38, 47, 0.45) !important;
  border-radius: 12px;
  color: var(--ecms-ink);
  font-weight: 700;
  background: transparent;
}

.detail-btn-outline:hover {
  border-color: var(--ecms-ink) !important;
  color: var(--ecms-ink) !important;
  background: var(--ecms-cream) !important;
}

.support-box {
  margin-top: 20px;
  padding: 14px;
  border-radius: 16px;
  background: var(--ecms-cream-deep);
  text-align: center;
}

.support-box .support-phone {
  font-size: 16px;
  font-weight: 800;
  color: var(--ecms-ink);
}

.session-item {
  background: #fff !important;
  padding: 16px !important;
  border-radius: 16px !important;
  border: 1px solid var(--ecms-line) !important;
}

.session-number {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: var(--ecms-cream-deep);
  color: var(--ecms-coral);
  font-family: var(--ecms-font-display);
  font-weight: 700;
  font-size: 16px;
}

/* ------------------------------------------------------------------ */
/* Responsive                                                         */
/* ------------------------------------------------------------------ */

@media (max-width: 1100px) {
  .home-stage {
    padding: 48px 40px 46px;
  }

  .home-stage-inner {
    gap: 36px;
  }

  .stage-visual {
    min-height: 470px;
  }

  .levels-inner {
    gap: 44px;
  }
}

@media (max-width: 900px) {
  .home-stage-inner {
    grid-template-columns: minmax(0, 1fr);
    gap: 40px;
  }

  .stage-visual {
    min-height: 460px;
  }

  .stage-photo {
    inset: 20px 10% 20px 6%;
  }

  .route-head {
    align-items: flex-start;
  }

  .route-track {
    grid-template-columns: minmax(0, 1fr);
    gap: 30px;
  }

  .route-stop,
  .route-stop + .route-stop {
    padding: 0 0 0 74px;
  }

  .route-stop + .route-stop::before {
    top: -16px;
    left: 26px;
    width: 0;
    height: 22px;
    border-top: 0;
    border-left: 2px dashed rgba(35, 38, 47, 0.28);
  }

  .route-index {
    position: absolute;
    top: 0;
    left: 0;
  }

  .route-stop-title {
    margin-top: 0;
  }

  .levels-inner {
    grid-template-columns: minmax(0, 1fr);
  }

  .levels-stairs .level-step {
    width: 100%;
  }

  .wall-notes {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .wall-note--2 {
    transform: rotate(1.2deg);
  }

  .wall-note--4 {
    grid-column: auto;
    transform: rotate(0.8deg);
  }

  .gate {
    padding: 44px 34px;
  }
}

@media (max-width: 960px) {
  .public-header {
    height: auto !important;
    min-height: 68px;
    padding: 12px 24px !important;
    flex-wrap: wrap;
    gap: 8px 12px;
  }

  .public-header-nav {
    order: 3;
    width: 100%;
    overflow-x: auto;
    padding-bottom: 2px;
    scrollbar-width: none;
    -webkit-mask-image: linear-gradient(to right, #000 88%, transparent);
    mask-image: linear-gradient(to right, #000 88%, transparent);
  }

  .public-header-nav::-webkit-scrollbar {
    display: none;
  }

  .public-header-nav a {
    flex: 0 0 auto;
    padding: 8px 12px !important;
  }

  .public-header-actions {
    gap: 8px !important;
  }
}

@media (max-width: 680px) {
  .home-stage {
    margin: 10px 12px 0;
    padding: 34px 22px 32px;
    border-radius: 24px;
  }

  h1.stage-title {
    font-size: 33px;
  }

  .stage-lead {
    font-size: 15.5px;
  }

  .stage-actions {
    flex-direction: column;
    align-items: stretch;
  }

  .stage-actions .ant-btn {
    width: 100%;
  }

  .stage-facts {
    grid-template-columns: minmax(0, 1fr);
  }

  .stage-visual {
    min-height: 360px;
  }

  .stage-photo {
    inset: 14px 4% 14px 2%;
  }

  .stage-sticker {
    padding: 8px 12px;
    font-size: 12px;
  }

  .stage-sticker--level {
    bottom: 4px;
    font-size: 13px;
  }

  .home-ticker {
    margin-top: 20px;
  }

  .home-ticker-item {
    padding-right: 30px;
    font-size: 11px;
  }

  .class-section {
    padding: 60px 16px 8px;
  }

  .class-rail {
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
  }

  .route-section {
    margin-top: 56px;
    padding: 62px 16px 60px;
  }

  .route-cta {
    width: 100%;
  }

  .levels-section {
    padding: 64px 16px;
  }

  .levels-inner {
    gap: 30px;
  }

  .level-step {
    padding: 18px 20px;
  }

  .level-step-top {
    flex-wrap: wrap;
  }

  .home-lookup {
    padding: 8px 12px 64px;
  }

  .home-lookup > .ant-card > .ant-card-body {
    padding: 26px 20px;
  }

  .home-lookup .ant-space-compact {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .home-lookup .ant-space-compact .ant-input-affix-wrapper,
  .public-home .home-lookup .ant-space-compact .ant-btn-primary {
    width: 100%;
    border-radius: 12px !important;
  }

  .wall-section {
    padding: 62px 16px 72px;
  }

  .wall-notes {
    grid-template-columns: minmax(0, 1fr);
  }

  .wall-note,
  .wall-note--2,
  .wall-note--3,
  .wall-note--4 {
    transform: none;
    grid-column: auto;
  }

  .gate-section {
    padding: 0 12px 64px;
  }

  .gate {
    padding: 34px 22px;
    border-radius: 24px;
  }

  .gate-actions {
    flex-direction: column;
    align-items: stretch;
  }

  .gate-actions .ant-btn {
    width: 100%;
  }

  .public-header {
    padding: 12px 16px !important;
  }

  .public-header .header-consult-btn {
    display: none;
  }

  .public-header .language-switch {
    padding-inline: 12px;
    font-size: 13.5px;
  }

  .public-header-actions .ant-btn {
    white-space: nowrap;
    padding-inline: 12px;
  }


  .public-page {
    padding: 40px 20px 72px;
  }

  .public-page-head {
    margin-bottom: 32px;
  }

  .about-hero {
    padding: 36px 22px;
    border-radius: 24px;
  }

  .about-stats {
    grid-template-columns: 1fr;
    margin-top: 28px;
  }

  .about-actions {
    flex-direction: column;
    align-items: stretch;
  }

  .about-actions .ant-btn {
    width: 100%;
  }

  .pricing-price {
    font-size: 30px;
  }

  .course-detail-hero {
    margin: 10px 12px 0;
    padding: 30px 22px 48px;
    border-radius: 24px;
  }

  .course-detail-body {
    margin-top: -28px;
    padding: 0 12px;
  }

  .detail-card .ant-card-body {
    padding: 20px;
  }

  .catalog-filter .ant-card-body {
    padding: 14px 16px;
  }

  .catalog-filter .ant-radio-group {
    display: flex;
    width: 100%;
  }

  .catalog-filter .ant-radio-button-wrapper {
    flex: 1;
    text-align: center;
    padding-inline: 4px;
    font-size: 12.5px;
  }
}

/* Compact lead form inside the consult modal */
.lead-form-compact.ant-form-vertical .ant-form-item-label {
  padding-bottom: 4px;
}

.lead-form-compact.ant-form-vertical .ant-form-item-label > label {
  font-size: 13px;
}

.lead-form-compact .ant-form-item-explain {
  font-size: 12px;
}

@media (prefers-reduced-motion: reduce) {
  .public-home *,
  .public-home *::before,
  .public-home *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }

  .home-ticker-track {
    animation: none;
  }
}

/* Homepage refinement: tighten the notes and give the student panel breathing room. */
.wall-notes {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  align-items: stretch;
  gap: 20px;
}

.wall-note--2 {
  margin-top: 0;
  padding-top: 28px;
  transform: translateY(16px) rotate(1.2deg);
}

.wall-note--3 {
  margin-top: 0;
  padding-top: 28px;
  transform: rotate(-1deg);
}

.wall-note--4 {
  grid-column: auto;
  padding: 28px 24px 24px;
  transform: translateY(12px) rotate(0.8deg);
}

.gate-section {
  padding-top: 48px;
}

.lead-modal {
  max-width: calc(100vw - 24px);
}

.lead-form-only {
  padding: 28px 30px 24px;
  background: #f6faff;
}

.lead-form-only .lead-section-label {
  margin: 4px 0 10px;
  color: #172b4d;
  font-size: 14px;
  font-weight: 800;
}

.lead-form-only .lead-section-label--secondary {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #d8e3f0;
}

.lead-form-compact .lead-placement-desc,
.lead-form-compact .lead-submit-note {
  display: none;
}

@media (max-width: 680px) {
  .wall-notes {
    grid-template-columns: minmax(0, 1fr);
  }

  .gate-section {
    padding: 32px 12px 64px;
  }

  .lead-form-only {
    padding: 24px 16px 18px;
  }

  .lead-form-pair {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 1024px) {
  .wall-notes {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .wall-note--2 {
    transform: rotate(1.2deg);
  }

  .wall-note--4 {
    grid-column: auto;
    transform: rotate(0.8deg);
  }
}

@media (max-width: 680px) {
  .wall-notes {
    grid-template-columns: minmax(0, 1fr);
  }

  .wall-note--2,
  .wall-note--3,
  .wall-note--4 {
    grid-column: auto;
    transform: none;
  }
}



@media (prefers-reduced-motion: no-preference) {
  .public-home > .home-reveal {
    opacity: 0;
    transform: translateY(20px);
    transition: opacity 680ms cubic-bezier(0.16, 1, 0.3, 1),
      transform 680ms cubic-bezier(0.16, 1, 0.3, 1);
  }

  .public-home > .home-reveal.is-revealed {
    opacity: 1;
    transform: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .public-home > .home-reveal,
  .public-home > .home-reveal.is-revealed {
    opacity: 1;
    transform: none;
    transition: none;
  }
}


/* ------------------------------------------------------------------ */
/* Consult modal + lead form                                          */
/* ------------------------------------------------------------------ */

.home-lookup .ant-space-compact .ant-input-affix-wrapper {
  border-radius: 14px 0 0 14px !important;
}

.lead-form-pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 12px;
}

.lead-form-compact .ant-input-affix-wrapper-focused,
.lead-form-compact .ant-select-focused .ant-select-selector,
.lead-form-compact textarea:focus {
  border-color: var(--ecms-ink) !important;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.26) !important;
}

.lead-form-compact .lead-cat-count,
.lead-form-compact .lead-course-count {
  display: none;
}

.lead-section-label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 2px 0 10px;
  color: var(--ecms-ink);
  font-size: 12.5px;
  font-weight: 800;
}

.lead-section-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--ecms-cream-deep);
  color: var(--ecms-coral);
  font-size: 11px;
  font-weight: 800;
}

.lead-modal .ant-modal-content {
  border-radius: 22px;
  overflow: hidden;
}

.lead-modal .ant-modal-close {
  top: 14px;
  right: 14px;
}

.lead-split {
  display: grid;
  grid-template-columns: 340px minmax(0, 1fr);
  min-height: 480px;
  background: #f8fbff;
}

/* Left poster panel */
.lead-poster {
  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 30px 26px 24px;
  color: var(--ecms-cream);
  background: #0e1b36;
  animation: poster-in 0.55s cubic-bezier(0.22, 0.8, 0.32, 1) both;
}

.lead-poster::after {
  content: '';
  position: absolute;
  left: -70px;
  bottom: -90px;
  width: 260px;
  height: 260px;
  border-radius: 50%;
  border: 1px dashed rgba(191, 219, 254, 0.25);
  animation: lead-halo 10s ease-in-out infinite alternate;
}

.lead-poster-tag {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--ecms-sun);
  color: var(--ecms-ink);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.lead-poster h3.lead-poster-title {
  margin: 16px 0 8px !important;
  color: var(--ecms-cream) !important;
  font-family: var(--ecms-font-display);
  font-size: 26px;
  line-height: 1.22;
  font-weight: 800;
  letter-spacing: -0.015em;
}

.lead-poster .lead-poster-lead {
  margin: 0 !important;
  color: rgba(239, 246, 255, 0.78);
  font-size: 13.5px;
  line-height: 1.55;
}

.lead-poster-list {
  position: relative;
  z-index: 1;
  display: grid;
  gap: 12px;
  margin: 26px 0 0;
  padding: 0;
  list-style: none;
}

.lead-poster-list li {
  position: relative;
  padding-left: 22px;
  color: rgba(239, 246, 255, 0.88);
  font-size: 13.5px;
  line-height: 1.45;
}

.lead-poster-list li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 5px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--ecms-sun);
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.18);
}

.lead-poster-stamp {
  align-self: flex-end;
  margin-top: 20px;
  padding: 5px 20px;
  background: var(--ecms-coral);
  color: var(--ecms-cream);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  transform: rotate(-4deg);
  box-shadow: 0 8px 18px -10px rgba(0, 0, 0, 0.5);
  animation: stamp-wiggle 6s ease-in-out infinite;
}

.lead-poster-foot {
  margin: auto 0 0;
  padding-top: 16px;
  border-top: 1px dashed rgba(191, 219, 254, 0.22);
  color: rgba(239, 246, 255, 0.6);
  font-size: 11.5px;
  line-height: 1.5;
}

/* Right form pane */
.lead-pane {
  position: relative;
  padding: 30px 30px 12px;
  background: #f8fbff;
}

.lead-mobile-head {
  display: none;
  margin-bottom: 14px;
}

.lead-mobile-tag {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 9px;
  border-radius: 999px;
  background: var(--ecms-sun);
  color: var(--ecms-ink);
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.lead-mobile-title {
  margin: 8px 0 0;
  font-family: var(--ecms-font-display);
  font-size: 20px;
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: -0.01em;
  color: var(--ecms-ink);
}

.lead-modal-close-row {
  margin-top: 2px;
  text-align: center;
  animation: lead-rise 0.4s 0.42s both;
}

.lead-modal-close-row .ant-btn-link {
  color: #94a3b8;
  font-size: 12px;
}

.lead-submit {
  transition: transform 0.22s ease, box-shadow 0.22s ease, filter 0.22s ease;
}

.lead-submit:not(:disabled):hover {
  transform: translateY(-1px);
  box-shadow: 0 16px 28px -14px rgba(35, 38, 47, 0.5) !important;
  filter: brightness(1.04);
  color: #23262f !important;
}

.lead-submit:not(:disabled):active {
  transform: translateY(1px) scale(0.995);
}

.lead-form-compact > * {
  animation: lead-rise 0.45s cubic-bezier(0.22, 0.8, 0.32, 1) both;
}

.lead-form-compact > *:nth-child(1) { animation-delay: 0.06s; }
.lead-form-compact > *:nth-child(2) { animation-delay: 0.11s; }
.lead-form-compact > *:nth-child(3) { animation-delay: 0.16s; }
.lead-form-compact > *:nth-child(4) { animation-delay: 0.21s; }
.lead-form-compact > *:nth-child(5) { animation-delay: 0.26s; }
.lead-form-compact > *:nth-child(6) { animation-delay: 0.31s; }
.lead-form-compact > *:nth-child(7) { animation-delay: 0.36s; }
.lead-form-compact > *:nth-child(8) { animation-delay: 0.41s; }

/* Floating consult button */
.floating-lead {
  position: fixed;
  right: 28px;
  bottom: 28px;
  z-index: 999;
  animation: float-bob 5s ease-in-out infinite;
}

.floating-lead-btn {
  transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
}

.floating-lead-btn:not(:disabled):hover {
  transform: translateY(-2px);
  border-color: #ffffff !important;
  box-shadow: 0 24px 42px -18px rgba(35, 38, 47, 0.72) !important;
}

.floating-lead-btn:active {
  transform: translateY(0);
}

.floating-lead .ant-badge-count {
  border: 2px solid #ffffff;
  font-weight: 800;
  animation: hot-pulse 2.4s ease-out infinite;
}

/* Header user pill */
.public-header .user-switch:hover {
  border-color: rgba(35, 38, 47, 0.4) !important;
  background: transparent !important;
  color: var(--ecms-ink) !important;
}

.public-header .user-switch:focus-visible {
  outline: 2px solid var(--ecms-sun);
  outline-offset: 2px;
}

@keyframes lead-rise {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes poster-in {
  from {
    opacity: 0;
    transform: translateX(-16px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes lead-halo {
  from {
    transform: translate(0, 0) rotate(0deg);
  }
  to {
    transform: translate(18px, -14px) rotate(-8deg);
  }
}

@keyframes stamp-wiggle {
  0%,
  100% {
    transform: rotate(-4deg);
  }
  50% {
    transform: rotate(-1deg) translateY(-2px);
  }
}

@keyframes float-bob {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-4px);
  }
}

@keyframes hot-pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(225, 29, 72, 0.45);
  }
  70% {
    box-shadow: 0 0 0 9px rgba(225, 29, 72, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(225, 29, 72, 0);
  }
}

@media (max-width: 1023px) {
  .lead-split {
    grid-template-columns: minmax(0, 1fr);
    min-height: 0;
  }

  .lead-poster {
    display: none;
  }

  .lead-mobile-head {
    display: block;
  }

  .lead-pane {
    padding: 22px 22px 10px;
  }
}

@media (max-width: 680px) {
  .lead-form-pair .ant-form-item {
    margin-bottom: 6px;
  }

  .lead-form-compact .lead-placement-tag {
    display: none;
  }

  .lead-pane {
    padding: 18px 18px 8px;
  }

  .lead-modal-close-row {
    margin-top: 6px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .floating-lead,
  .floating-lead .ant-badge-count,
  .lead-poster,
  .lead-poster::after,
  .lead-poster-stamp,
  .lead-form-compact > *,
  .lead-modal-close-row {
    animation: none !important;
  }

  .floating-lead-btn,
  .lead-submit {
    transition: none !important;
  }
}

/* ==================================================================== */
/* Visual refresh — cool study path system                              */
/* Editorial navy + ice blue. One blue accent per surface.             */
/* ==================================================================== */

/* ------------------------------------------------------------------ */
/* Public header — sticky glass rail                                  */
/* ------------------------------------------------------------------ */

.public-header {
  position: sticky;
  top: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  height: 72px;
  padding: 0 40px;
  border-bottom: 1px solid rgba(219, 231, 245, 0.9);
  background: rgba(246, 251, 255, 0.86);
  backdrop-filter: blur(18px) saturate(150%);
  -webkit-backdrop-filter: blur(18px) saturate(150%);
  box-shadow: 0 14px 34px -30px rgba(14, 27, 54, 0.75);
}

.public-header-brand {
  display: inline-flex;
  align-items: center;
  padding: 6px 2px;
  flex: 0 0 auto;
  line-height: 0;
}

.public-header-brand img {
  display: block;
  height: 38px;
  width: auto;
  object-fit: contain;
}

.public-header-nav {
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
}

.public-header-nav .public-header-link {
  position: relative;
  display: inline-flex;
  align-items: center;
  height: 38px;
  padding: 0 13px;
  border-radius: 999px;
  color: #46546c;
  font-size: 15.5px;
  font-weight: 750;
  letter-spacing: -0.01em;
  white-space: nowrap;
  text-decoration: none;
  transition: color 0.2s ease, background 0.2s ease;
}

.public-header-nav .public-header-link:hover {
  color: var(--ecms-coral) !important;
  background: rgba(219, 234, 254, 0.55) !important;
  text-decoration: none;
}

.public-header-nav .public-header-link.is-active {
  color: var(--ecms-ink);
  background: transparent;
  border-radius: 0;
}

.public-header-nav .public-header-link.is-active:hover {
  background: transparent !important;
  border-radius: 0;
}

.public-header-nav .public-header-link.is-active::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 3px;
  width: 16px;
  height: 2px;
  border-radius: 2px;
  background: var(--ecms-coral);
  transform: translateX(-50%);
}

.public-header-actions {
  flex: 0 0 auto;
}

.public-header-actions .ant-space-item {
  display: inline-flex;
}

.public-header .header-login-btn {
  height: 40px;
  padding: 0 18px;
  border: 1px solid rgba(24, 39, 65, 0.16);
  border-radius: 14px;
  background: #ffffff;
  color: var(--ecms-ink);
  font-size: 13.5px;
  font-weight: 800;
  box-shadow: 0 8px 20px -16px rgba(14, 27, 54, 0.6);
  transition: border-color 0.2s ease, color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
}

.public-header .header-login-btn:hover {
  border-color: var(--ecms-ink) !important;
  background: rgba(241, 246, 253, 0.7) !important;
  color: var(--ecms-ink) !important;
  transform: none;
  box-shadow: 0 8px 20px -16px rgba(14, 27, 54, 0.6);
}

.public-header .language-switch {
  height: 40px;
  border-radius: 14px;
  border-color: rgba(24, 39, 65, 0.16);
  background: rgba(255, 255, 255, 0.6);
}

/* ------------------------------------------------------------------ */
/* Public footer — navy closing panel                                  */
/* ------------------------------------------------------------------ */

.public-footer.ant-layout-footer {
  position: relative;
  overflow: hidden;
  padding: 64px 40px 24px;
  background: #081428;
  color: #c9dcf5;
}

.public-footer-inner {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 0.85fr) minmax(0, 1fr);
  gap: 48px;
  max-width: 1160px;
  margin: 0 auto;
}

.public-footer-brand p {
  max-width: 380px;
  margin: 16px 0 0;
  color: rgba(203, 222, 247, 0.72);
  font-size: 13.5px;
  line-height: 1.7;
}

.public-footer-logo {
  display: inline-block;
  line-height: 0;
}

.public-footer-logo img {
  width: 114px;
  height: auto;
  filter: brightness(0) invert(1);
  opacity: 0.94;
}

.public-footer-nav,
.public-footer-contact {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 34px;
  position: relative;
}

.public-footer-nav::before,
.public-footer-contact::before {
  position: absolute;
  top: 0;
  left: 0;
  color: #8fc3ff;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}

.public-footer-nav::before {
  content: 'Khám phá';
}

.public-footer-contact::before {
  content: 'Liên hệ';
}

.public-footer-nav a {
  width: fit-content;
  color: rgba(226, 238, 255, 0.78);
  font-size: 13.5px;
  font-weight: 700;
  text-decoration: none;
  transition: color 0.2s ease, transform 0.2s ease;
}

.public-footer-nav a:hover {
  color: #ffffff;
  transform: translateX(3px);
}

.public-footer-contact span {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  color: rgba(226, 238, 255, 0.78);
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.5;
}

.public-footer-contact .anticon {
  margin-top: 3px;
  color: #8fc3ff;
  font-size: 13px;
}

.public-footer-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 24px;
  max-width: 1160px;
  margin: 48px auto 0;
  padding-top: 22px;
  border-top: 1px solid rgba(147, 197, 253, 0.16);
  color: rgba(190, 212, 240, 0.55);
  font-size: 12px;
  font-weight: 600;
}

/* ------------------------------------------------------------------ */
/* Shared section eyebrow                                             */
/* ------------------------------------------------------------------ */

.section-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
  color: var(--ecms-coral);
  font-size: 11.5px;
  font-weight: 800;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.section-eyebrow-line {
  display: inline-block;
  width: 26px;
  height: 2px;
  border-radius: 2px;
  background: currentColor;
}

.section-eyebrow--light {
  color: #8fc3ff;
}

/* ------------------------------------------------------------------ */
/* Hero — deep study stage                                            */
/* ------------------------------------------------------------------ */

.home-stage {
  background: #2563eb;
  box-shadow: 0 44px 90px -64px rgba(37, 99, 235, 0.48);
  background-image: conic-gradient(
    rgba(255, 255, 255, 0.045) 25%,
    transparent 0 50%,
    rgba(255, 255, 255, 0.045) 0 75%,
    transparent 0
  );
  background-size: 58px 58px;
}

.home-stage::before {
  content: '';
  position: absolute;
  top: -120px;
  right: 18%;
  width: 360px;
  height: 360px;
  border: 1px solid rgba(147, 197, 253, 0.14);
  border-radius: 50%;
  pointer-events: none;
}

.stage-copy {
  min-width: 0;
}

.stage-eyebrow {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 22px;
  padding: 7px 14px;
  border: 1px solid rgba(147, 197, 253, 0.26);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  color: #cfe3ff;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  backdrop-filter: blur(6px);
}

.stage-eyebrow-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #60a5fa;
  box-shadow: 0 0 0 4px rgba(96, 165, 250, 0.24);
}

.stage-eyebrow-sep {
  width: 1px;
  height: 12px;
  background: rgba(191, 219, 254, 0.35);
}

.stage-title-mark {
  color: #f5c451;
  box-shadow: none;
}

.public-home .stage-cta-primary.ant-btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  border: 1px solid rgba(14, 27, 54, 0.25) !important;
  background: #eef5ff !important;
  color: #172b4d !important;
  box-shadow: 0 12px 24px -18px rgba(14, 27, 54, 0.5);
}

.public-home .stage-cta-primary.ant-btn-primary:not(:disabled):hover {
  background: rgba(255, 255, 255, 0.85) !important;
  border-color: rgba(14, 27, 54, 0.5) !important;
  color: #172b4d !important;
  transform: translateY(-1px);
  box-shadow: 0 16px 28px -20px rgba(14, 27, 54, 0.6);
}

.stage-cta-arrow {
  transition: transform 0.25s ease;
}

.stage-cta-primary:hover .stage-cta-arrow {
  transform: translateX(4px);
}

.stage-actions-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin-top: 14px;
  color: rgba(219, 234, 254, 0.68);
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.stage-actions-meta span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.stage-actions-meta span::before {
  content: '✓';
  color: #8fc3ff;
  font-size: 11px;
  font-weight: 800;
}

.stage-lookup-link {
  margin-top: 16px !important;
}

.stage-lookup-link:hover {
  text-decoration: underline;
  text-underline-offset: 5px;
}

.stage-facts {
  margin-top: 26px;
}

.stage-photo {
  box-shadow:
    18px 26px 60px -30px rgba(4, 12, 28, 0.8),
    0 0 0 1px rgba(147, 197, 253, 0.14);
  animation: stage-photo-float 6s ease-in-out infinite;
}

@keyframes stage-photo-float {
  0%,
  100% {
    transform: rotate(-2.2deg) translateY(0);
  }

  50% {
    transform: rotate(-2.2deg) translateY(-8px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .stage-photo {
    animation: none;
  }
}

.stage-doodles {
  position: absolute;
  z-index: 3;
  inset: 0;
  pointer-events: none;
}

.stage-doodle {
  position: absolute;
  display: grid;
  width: 54px;
  height: 54px;
  place-items: center;
  border: 1px solid rgba(255, 255, 255, 0.78);
  border-radius: 17px;
  font-size: 27px;
  line-height: 1;
  box-shadow:
    0 17px 26px -15px rgba(8, 20, 40, 0.72),
    inset 0 2px 0 rgba(255, 255, 255, 0.82),
    inset 0 -4px 0 rgba(20, 35, 75, 0.08);
  transform-style: preserve-3d;
}

.stage-doodle--books {
  top: 19%;
  left: -10px;
  background: linear-gradient(145deg, #fff7d6, #ffd56b);
  transform: rotate(-10deg);
}

.stage-doodle--idea {
  top: 54%;
  right: -6px;
  background: linear-gradient(145deg, #e9ddff, #b7a0ff);
  transform: rotate(9deg);
}

.stage-doodle--cap {
  right: 12%;
  bottom: 10%;
  background: linear-gradient(145deg, #d6f7e7, #83dbb0);
  transform: rotate(7deg);
}

.stage-sticker--test {
  border: 1px solid rgba(147, 197, 253, 0.3);
  color: var(--ecms-navy);
}

.stage-sticker--test strong {
  color: var(--ecms-coral);
}

.stage-sticker--level {
  background: #12294a;
  border: 1px solid rgba(147, 197, 253, 0.3);
}

@media (max-width: 680px) {
  .stage-doodle {
    width: 44px;
    height: 44px;
    border-radius: 14px;
    font-size: 22px;
  }

  .stage-doodle--books {
    top: 15%;
    left: -2px;
  }

  .stage-doodle--idea {
    top: 47%;
    right: -2px;
  }

  .stage-doodle--cap {
    right: 14%;
    bottom: 8%;
  }
}

/* ------------------------------------------------------------------ */
/* Proof strip — service facts                                        */
/* ------------------------------------------------------------------ */

.home-metrics {
  position: relative;
  z-index: 3;
  max-width: 1248px;
  margin: -38px auto 0;
  padding: 0 24px;
}

.home-metrics-inner {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border: 1px solid rgba(219, 231, 245, 0.95);
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow:
    0 34px 64px -42px rgba(14, 27, 54, 0.55),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(10px);
  overflow: hidden;
}

.home-metric {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px 20px;
  border-left: 1px solid var(--ecms-line);
}

.home-metric:first-child {
  border-left: 0;
}

.home-metric-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 42px;
  height: 42px;
  border-radius: 13px;
  background: #e8f1ff;
  color: #1d4ed8;
  font-size: 18px;
}

.home-metric-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.home-metric-copy strong {
  color: var(--ecms-ink);
  font-family: var(--ecms-font-display);
  font-size: 20px;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.02em;
}

.home-metric-copy span {
  margin-top: 3px;
  color: var(--ecms-ink-soft);
  font-size: 12px;
  font-weight: 700;
  line-height: 1.35;
}

/* ------------------------------------------------------------------ */
/* Primary actions — one flat brand blue                              */
/* ------------------------------------------------------------------ */

.public-home .ant-btn-primary {
  border-color: #1d4ed8;
  background: #1d4ed8;
  color: #ffffff;
  box-shadow: 0 14px 26px -18px rgba(29, 78, 216, 0.8);
}

.public-home .ant-btn-primary:not(:disabled):hover {
  border-color: #1e40af !important;
  background: #1e40af !important;
  color: #ffffff !important;
}

/* ------------------------------------------------------------------ */
/* Course passes — sharper media and proof chips                      */
/* ------------------------------------------------------------------ */

.class-head {
  align-items: flex-end;
}

.class-pass {
  border-color: #d7e5f5;
}

.class-pass:hover {
  border-color: #b9d3f2;
}

.class-pass-index {
  position: absolute;
  top: 14px;
  right: 14px;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 50%;
  background: rgba(8, 20, 40, 0.66);
  color: #dbeafe;
  font-family: var(--ecms-font-display);
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  backdrop-filter: blur(6px);
}

.class-pass-cat {
  color: #1e40af;
}

.class-pass-price strong {
  color: #7c2d12;
}

/* ------------------------------------------------------------------ */
/* Placement route — navy workshop                                    */
/* ------------------------------------------------------------------ */

.route-section {
  position: relative;
  overflow: hidden;
  background: #0a1830;
}

.route-section::after {
  content: '';
  position: absolute;
  right: -140px;
  bottom: -190px;
  width: 420px;
  height: 420px;
  border: 1px dashed rgba(147, 197, 253, 0.18);
  border-radius: 50%;
  pointer-events: none;
}

.route-inner {
  position: relative;
  z-index: 1;
}

h2.route-title {
  color: #f4f9ff !important;
}

.route-lead {
  color: rgba(219, 234, 254, 0.78) !important;
}

.route-cta {
  border-color: transparent;
  background: #2563eb;
  color: #ffffff;
  box-shadow: 0 20px 40px -20px rgba(37, 99, 235, 0.85);
}

.public-home .route-cta.ant-btn-primary:not(:disabled):hover {
  background: #1d4ed8 !important;
  color: #ffffff !important;
  transform: translateY(-1px);
}

.route-cta-note {
  background: rgba(255, 255, 255, 0.16);
  color: #eaf5ff;
  border: 1px solid rgba(255, 255, 255, 0.24);
}

.route-track {
  gap: 18px;
  align-items: stretch;
}

.route-stop {
  padding: 26px 24px 28px;
  border: 1px solid rgba(147, 197, 253, 0.18);
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.05);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
  transition: transform 0.25s ease, border-color 0.25s ease, background 0.25s ease;
}

.route-stop:hover {
  transform: translateY(-4px);
  border-color: rgba(147, 197, 253, 0.38);
  background: rgba(255, 255, 255, 0.08);
}

.route-stop + .route-stop {
  padding-left: 24px;
}

.route-stop + .route-stop::before {
  display: none;
}

.route-index,
.route-stop:nth-child(n) .route-index {
  position: static;
  width: 40px;
  height: 40px;
  border: 1px solid rgba(191, 219, 254, 0.28);
  background: rgba(59, 130, 246, 0.2);
  color: #dbeafe;
  font-size: 15px;
}

.route-stop-copy {
  margin-top: 16px;
}

.route-stop-note {
  display: block;
  margin-bottom: 7px;
  color: #8fc3ff;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.route-stop-title {
  margin-top: 0;
  color: #f1f7ff;
  font-size: 16.5px;
}

.route-stop-desc {
  margin: 8px 0 0 !important;
  color: #b9c8dc !important;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.6;
}

@media (max-width: 900px) {
  .route-stop {
    height: auto;
    min-height: 0;
  }
}

/* ------------------------------------------------------------------ */
/* Level staircase — CEFR steps                                       */
/* ------------------------------------------------------------------ */

.levels-copy {
  max-width: 470px;
}

.levels-points {
  display: grid;
  gap: 12px;
  margin: 24px 0 0;
  padding: 0;
  list-style: none;
}

.levels-points li {
  position: relative;
  padding-left: 14px;
  color: #44536b;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.5;
}

.levels-points li::before {
  content: '';
  position: absolute;
  top: 0.62em;
  left: 0;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #0f766e;
}

.levels-cta {
  height: 52px;
  margin-top: 28px;
  padding: 0 26px;
  border-radius: 14px;
  font-size: 15px;
  font-weight: 800;
}

.levels-cta .anticon {
  transition: transform 0.25s ease;
}

.levels-cta:hover .anticon {
  transform: translateX(4px);
}

.level-step {
  position: relative;
  overflow: hidden;
  transition: transform 0.25s ease, box-shadow 0.25s ease;
}

.level-step::after {
  content: '';
  position: absolute;
  right: -60px;
  bottom: -60px;
  width: 160px;
  height: 160px;
  border: 1px dashed rgba(29, 78, 216, 0.16);
  border-radius: 50%;
  pointer-events: none;
}

.level-step:hover {
  transform: translateX(-4px);
  box-shadow: 0 26px 42px -34px rgba(14, 27, 54, 0.55);
}

.level-rank {
  color: #1d4ed8;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.level-step-main {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px 12px;
  margin-top: 8px;
}

.level-band {
  font-size: 24px;
}

.level-name {
  margin-top: 0;
  color: #44536b;
  font-size: 14px;
}

.level-desc {
  max-width: 46ch;
}

/* ------------------------------------------------------------------ */
/* Status lookup — focused search card                                */
/* ------------------------------------------------------------------ */

.home-lookup > .lookup-card {
  border: 1px solid rgba(215, 229, 245, 0.95) !important;
  border-radius: 30px !important;
  background: #ffffff !important;
  box-shadow: 0 38px 80px -52px rgba(14, 27, 54, 0.5) !important;
}

.home-lookup > .lookup-card > .ant-card-body {
  padding: 34px 36px 38px;
}

.lookup-head {
  display: flex;
  align-items: flex-start;
  gap: 18px;
}

.lookup-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 52px;
  height: 52px;
  border-radius: 16px;
  background: #1d4ed8;
  color: #ffffff;
  font-size: 21px;
  box-shadow: 0 16px 30px -18px rgba(37, 99, 235, 0.85);
}

.lookup-head-copy {
  flex: 1;
  min-width: 0;
}

.lookup-eyebrow {
  display: block;
  margin-bottom: 6px;
  color: #1d4ed8;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}

.lookup-title {
  margin: 0 !important;
  color: var(--ecms-ink);
  font-size: clamp(21px, 2.4vw, 28px) !important;
  line-height: 1.25;
  letter-spacing: -0.02em;
}

.lookup-lead {
  max-width: 70ch;
  margin: 8px 0 0 !important;
  color: var(--ecms-ink-soft) !important;
  font-size: 14px;
  line-height: 1.65;
}

.lookup-search {
  margin-top: 24px;
  padding: 16px;
  border: 1px solid #dbe7f5;
  border-radius: 18px;
  background: #f2f7fd;
}

.lookup-search .ant-space-compact {
  width: 100%;
}

.home-lookup .lookup-search .lookup-input.ant-input-affix-wrapper {
  height: 52px;
  padding-inline: 16px;
  border: 1px solid #cfe0f4 !important;
  border-radius: 12px 0 0 12px !important;
  background: #ffffff !important;
  box-shadow: none !important;
}

.home-lookup .lookup-search .lookup-input.ant-input-affix-wrapper-focused {
  border-color: #2563eb !important;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15) !important;
}

.lookup-search-icon {
  color: #1d4ed8;
  font-size: 15px;
}

.home-lookup .lookup-search .lookup-submit.ant-btn-primary {
  height: 52px;
  padding: 0 32px;
  border: 0 !important;
  border-radius: 0 12px 12px 0 !important;
  background: #1e40af !important;
  color: #ffffff !important;
  font-weight: 800;
  box-shadow: none !important;
}

.home-lookup .lookup-search .lookup-submit.ant-btn-primary:not(:disabled):hover {
  background: #1d4ed8 !important;
  color: #ffffff !important;
}

.lookup-hints {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 20px;
  margin-top: 12px;
  padding: 0 2px;
}

.lookup-hints span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #5c6b84;
  font-size: 11.5px;
  font-weight: 700;
}

.lookup-hints .anticon {
  color: #1d4ed8;
  font-size: 12px;
}

.lookup-loading {
  padding: 38px 0 10px;
  text-align: center;
}

.lookup-loading .ant-typography {
  margin: 14px 0 0 !important;
  font-size: 13px;
}

.lookup-results {
  display: grid;
  gap: 24px;
  margin-top: 28px;
}

.lookup-group {
  display: grid;
  gap: 12px;
}

.lookup-group-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 !important;
  font-family: var(--ecms-font-body) !important;
  font-size: 13.5px !important;
  font-weight: 800;
  letter-spacing: 0.01em;
}

.lookup-group-title .anticon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  font-size: 12px;
}

.lookup-group-title--student {
  color: var(--ecms-ink);
}

.lookup-group-title--student .anticon {
  background: #e8f1ff;
  color: #1d4ed8;
}

.lookup-group-title--lead {
  color: #1d4ed8;
}

.lookup-group-title--lead .anticon {
  background: #e8f1ff;
}

.home-lookup .lookup-card .lookup-result.ant-card {
  border: 1px solid #dbe7f5 !important;
  border-radius: 16px !important;
  background: #ffffff !important;
  box-shadow: none !important;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.home-lookup .lookup-card .lookup-result.ant-card:hover {
  box-shadow: 0 20px 36px -32px rgba(14, 27, 54, 0.5) !important;
}

.home-lookup .lookup-card .lookup-result--student.ant-card,
.home-lookup .lookup-card .lookup-result--lead.ant-card {
  border-color: #cbd5e1 !important;
  background: #ffffff !important;
}

.home-lookup .lookup-card .lookup-result .ant-card-body > div:first-child .ant-tag {
  display: inline-block;
}

.lookup-result .ant-card-body {
  padding: 18px 20px;
}

.lookup-result-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px 22px;
}

.lookup-result-main {
  flex: 1;
  min-width: 240px;
}

.lookup-name {
  margin: 0 !important;
  color: var(--ecms-ink);
  font-size: 17px !important;
  line-height: 1.35;
}

.lookup-tag.ant-tag,
.lookup-result .ant-tag {
  margin-inline-end: 0;
  border: 1px solid #cfe0f4 !important;
  border-radius: 999px;
  background: #eef5ff !important;
  color: #1d4ed8 !important;
  font-size: 11.5px;
  font-weight: 700;
}

.lookup-tag.ant-tag .anticon,
.lookup-result .ant-tag .anticon {
  color: #1d4ed8 !important;
}

.course-tag.ant-tag,
.course-owned-tag.ant-tag,
.course-detail-page .ant-tag {
  border: 1px solid #cfe0f4 !important;
  background: #eef5ff !important;
  color: #1d4ed8 !important;
}

.course-detail-page .ant-tag .anticon {
  color: #1d4ed8 !important;
}

.lookup-meta {
  margin: 10px 0 0 !important;
  color: #5c6b84;
  font-size: 13px;
}

.lookup-meta strong {
  color: var(--ecms-ink);
  font-weight: 700;
}

.lookup-meta-sep {
  display: inline-block;
  width: 1px;
  height: 11px;
  margin: 0 10px;
  background: #d7e5f5;
  vertical-align: middle;
}

.lookup-time {
  margin: 6px 0 0 !important;
  font-size: 12px !important;
}

.lookup-note {
  margin-top: 10px;
  padding: 10px 12px;
  border: 1px solid #dbe7f5;
  border-radius: 10px;
  background: #f7fbff;
  color: #5c6b84;
  font-size: 13px;
  line-height: 1.55;
}

.lookup-alert {
  flex: 0 0 260px;
  max-width: 300px;
}

.lookup-alert .ant-alert {
  border-radius: 12px;
}

.lookup-action.ant-btn {
  height: 40px;
  border-radius: 10px;
  font-weight: 800;
}

.lookup-action--student.ant-btn,
.lookup-empty-copy .ant-btn {
  height: 40px;
  padding: 0 24px;
  border: 1px solid #1e40af !important;
  border-radius: 14px !important;
  background: #1e40af;
  color: #ffffff;
  font-weight: 800;
  box-shadow: 0 14px 24px -18px rgba(14, 27, 54, 0.7);
}

.lookup-action--student.ant-btn:hover,
.lookup-empty-copy .ant-btn:hover {
  border-color: #1d4ed8 !important;
  background: #1d4ed8 !important;
  color: #ffffff !important;
}

.lookup-empty.ant-empty {
  padding: 34px 20px;
  border: 1px dashed #cfe0f4;
  border-radius: 16px;
  background: #f8fbff;
  margin: 0;
}

.lookup-empty-copy {
  display: grid;
  gap: 8px;
  justify-items: center;
  max-width: 480px;
  margin: 0 auto;
}

.lookup-empty-title {
  color: var(--ecms-ink);
  font-size: 14.5px;
}

.lookup-empty-copy .ant-typography {
  margin: 0 !important;
  font-size: 12.5px;
}

.lookup-empty-copy .ant-btn {
  margin-top: 6px;
}

/* ------------------------------------------------------------------ */
/* Why ECMS — pinned notes wall                                       */
/* ------------------------------------------------------------------ */

.wall-section {
  background: #0b1a34;
}

.wall-section#why-ecms-section {
  background: #1d4ed8;
}

.wall-note--4 {
  background: #0f5b52;
}

.wall-note--2,
.wall-note--3 {
  background: #f2f7fd;
}

.wall-section#why-ecms-section .wall-note--2 {
  background: #dc2626;
}

.wall-note {
  transition: box-shadow 0.25s ease, border-color 0.25s ease;
}

.wall-note:hover {
  box-shadow: 0 34px 54px -30px rgba(0, 0, 0, 0.68);
}

/* ------------------------------------------------------------------ */
/* Student gate — bright closing invitation                            */
/* ------------------------------------------------------------------ */

.gate-section {
  background: #081428;
}

.gate {
  position: relative;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.6);
  background: #eef5ff;
  box-shadow: 0 40px 80px -54px rgba(4, 12, 28, 0.9);
}

.gate::after {
  content: '';
  position: absolute;
  right: -80px;
  top: -110px;
  width: 300px;
  height: 300px;
  border: 1px dashed rgba(29, 78, 216, 0.18);
  border-radius: 50%;
  pointer-events: none;
}

.gate-copy,
.gate-actions {
  position: relative;
  z-index: 1;
}

.gate-eyebrow {
  display: block;
  margin-bottom: 10px;
  color: rgba(14, 27, 54, 0.62);
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}

.public-home .gate-login.ant-btn-primary {
  border-color: transparent;
  background: #1e40af;
  color: #ffffff;
  box-shadow: 0 18px 32px -20px rgba(14, 27, 54, 0.8);
}

.public-home .gate-login.ant-btn-primary:not(:disabled):hover {
  background: #1d4ed8 !important;
  color: #ffffff !important;
}

.gate-contact {
  border-color: rgba(14, 27, 54, 0.25) !important;
  color: var(--ecms-ink) !important;
  background: rgba(255, 255, 255, 0.5);
}

.gate-contact:hover {
  border-color: rgba(14, 27, 54, 0.5) !important;
  background: rgba(255, 255, 255, 0.85) !important;
}

/* ------------------------------------------------------------------ */
/* Lead form — shared base (modal compact + page full)                */
/* ------------------------------------------------------------------ */

.lead-form {
  color: var(--ecms-ink);
  font-family: var(--ecms-font-body);
}

.lead-form .ant-form-item-label > label {
  height: auto;
  color: #33425c;
  font-size: 13.5px;
  font-weight: 700;
}

.lead-form .ant-form-item-label > label .lead-label {
  font-weight: 700;
}

.lead-form .ant-form-item-tooltip {
  color: #8394ad;
}

.lead-form .ant-input-affix-wrapper,
.lead-form .ant-input,
.lead-form .ant-select-selector {
  border-color: #cfe0f4 !important;
  border-radius: 10px !important;
  background: #fbfdff !important;
  box-shadow: none !important;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}

.lead-form .ant-input-affix-wrapper:hover,
.lead-form .ant-input:hover,
.lead-form .ant-select:not(.ant-select-disabled):hover .ant-select-selector {
  border-color: #a9c8ea !important;
  background: #ffffff !important;
}

.lead-form .ant-input-affix-wrapper-focused,
.lead-form .ant-input:focus,
.lead-form .ant-select-focused .ant-select-selector,
.lead-form textarea:focus {
  border-color: #2563eb !important;
  background: #ffffff !important;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15) !important;
}

.lead-input-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #8496b0;
  font-size: 14px;
  transition: color 0.2s ease;
}

.lead-form .ant-input-affix-wrapper-focused .lead-input-icon {
  color: #1d4ed8;
}

.lead-select-icon {
  color: #8496b0;
}

.lead-label {
  color: #33425c;
  font-weight: 700;
}

.lead-req {
  margin-left: 2px;
  color: #d4385b;
  font-weight: 800;
}

.lead-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
}

.lead-section-label {
  margin: 4px 0 12px;
  color: #22314a;
  font-size: 12px;
  letter-spacing: 0.02em;
}

.lead-section-hint {
  margin-left: auto;
  padding: 2px 8px;
  border-radius: 999px;
  background: #eef5ff;
  color: #7186a4;
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
}

.lead-form-hint {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  margin: -2px 0 18px;
  padding: 10px 12px;
  border: 1px solid #dceafa;
  border-radius: 10px;
  background: #f2f8ff;
  color: #4b5c75;
  font-size: 12px;
  line-height: 1.5;
}

.lead-form-hint .anticon {
  margin-top: 2px;
  color: #1d4ed8;
  font-size: 13px;
}

/* Full-page intro */

.lead-form-full .lead-form-intro {
  position: relative;
  overflow: hidden;
  margin-bottom: 20px;
  padding: 20px 22px;
  border-radius: 18px;
  background: #0e1b36;
  color: #eaf4ff;
  box-shadow: 0 22px 38px -30px rgba(8, 20, 40, 0.8);
}

.lead-form-full .lead-form-intro::after {
  content: '';
  position: absolute;
  right: -46px;
  bottom: -70px;
  width: 180px;
  height: 180px;
  border: 1px dashed rgba(147, 197, 253, 0.24);
  border-radius: 50%;
  pointer-events: none;
}

.lead-form-kicker {
  display: block;
  color: #8fc3ff;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}

.lead-form-full .lead-form-title {
  position: relative;
  z-index: 1;
  margin: 8px 0 0 !important;
  color: #ffffff !important;
  font-family: var(--ecms-font-display);
  font-size: clamp(20px, 2.1vw, 26px);
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.02em;
}

.lead-form-full .lead-form-sub {
  position: relative;
  z-index: 1;
  max-width: 52ch;
  margin: 8px 0 0 !important;
  color: rgba(219, 234, 254, 0.78) !important;
  font-size: 13px;
  line-height: 1.6;
}

/* Two-step progress rail */

.lead-progress {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 20px;
  padding: 11px 14px;
  border: 1px solid #dbe7f5;
  border-radius: 14px;
  background: #f5faff;
}

.lead-progress-step {
  display: flex;
  align-items: center;
  gap: 8px;
  opacity: 0.55;
}

.lead-progress-step.is-active {
  opacity: 1;
}

.lead-progress-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: 1px solid #cfe0f4;
  border-radius: 50%;
  background: #ffffff;
  color: #7186a4;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.03em;
}

.lead-progress-step.is-active .lead-progress-num {
  border-color: transparent;
  background: #1d4ed8;
  color: #ffffff;
  box-shadow: 0 6px 12px -8px rgba(29, 78, 216, 0.8);
}

.lead-progress-label {
  color: #5c6b84;
  font-size: 11.5px;
  font-weight: 800;
  white-space: nowrap;
}

.lead-progress-step.is-active .lead-progress-label {
  color: #22314a;
}

.lead-progress-bar {
  flex: 1;
  min-width: 18px;
  border-top: 2px dashed #c7d9f1;
}

/* Placement test invitation */

.lead-placement .ant-form-item-control-input-content {
  display: block;
}

.lead-placement-box.ant-checkbox-wrapper {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  width: 100%;
  margin: 0;
  padding: 14px 16px;
  border: 1px solid #cfe0f4;
  border-radius: 14px;
  background: #ffffff;
  transition: border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
}

.lead-placement-box.ant-checkbox-wrapper:hover {
  border-color: #93c5fd;
  background: #f5faff;
}

.lead-placement-box.ant-checkbox-wrapper-checked {
  border-color: #1d4ed8;
  background: #eef5ff;
  box-shadow: 0 0 0 3px rgba(29, 78, 216, 0.12);
}

.lead-placement-box .ant-checkbox {
  margin-top: 2px;
}

.lead-placement-box .ant-checkbox-inner {
  width: 18px;
  height: 18px;
  border-radius: 5px;
  border-color: #a9c8ea;
}

.lead-placement-box .ant-checkbox-checked .ant-checkbox-inner {
  border-color: #1d4ed8;
  background: #1d4ed8;
}

.lead-placement-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.lead-placement-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  color: #22314a;
  font-size: 13px;
  font-weight: 800;
  line-height: 1.4;
}

.lead-placement-tag.ant-tag {
  margin: 0;
  padding: 0 7px;
  border: 0 !important;
  border-radius: 999px;
  background: #e8f1ff !important;
  color: #1d4ed8 !important;
  font-size: 9.5px;
  font-weight: 800;
  line-height: 17px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.lead-placement-desc {
  color: #63748d;
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.45;
}

/* Submit block */

.lead-submit-wrap {
  margin-top: 4px;
  padding-top: 18px;
  border-top: 1px dashed #dbe7f5;
}

.lead-form-full .lead-submit-wrap {
  margin-top: 8px;
}

.lead-submit.ant-btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  height: 52px;
  border: 0;
  border-radius: 14px;
  background: #1e40af;
  color: #ffffff;
  font-size: 15px;
  font-weight: 800;
  letter-spacing: -0.01em;
  box-shadow:
    0 18px 34px -18px rgba(37, 99, 235, 0.8),
    inset 0 1px 0 rgba(255, 255, 255, 0.24);
}

.lead-submit.ant-btn-primary:not(:disabled):hover {
  background: #1d4ed8 !important;
  color: #ffffff !important;
  transform: translateY(-1px);
  box-shadow:
    0 24px 40px -18px rgba(37, 99, 235, 0.9),
    inset 0 1px 0 rgba(255, 255, 255, 0.24) !important;
}

.lead-submit-arrow {
  transition: transform 0.25s ease;
}

.lead-submit:hover .lead-submit-arrow {
  transform: translateX(4px);
}

.lead-submit-note {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
  color: #6b7a93;
  font-size: 11px;
  font-weight: 600;
  text-align: center;
}

.lead-submit-note .anticon {
  color: #1d4ed8;
  font-size: 12px;
}

.lead-submit-note span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.lead-submit-dot {
  display: inline-block;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: #b6c6de;
}

/* Compact form tweaks inside the consult modal */

/* Compact modal: the section labels already carry the 01 / 02 numbering,
   so the decorative rail only adds scroll length. Keep it for the full form. */
.lead-form-compact .lead-progress {
  display: none;
}

.lead-form-compact .lead-section-label {
  margin: 10px 0 8px;
  font-size: 11.5px;
}

.lead-form-compact .lead-section-label:first-of-type {
  margin-top: 0;
}

.lead-form-compact .lead-section-hint {
  font-size: 9px;
}

.lead-form-compact .lead-form-hint {
  margin-bottom: 12px;
  padding: 8px 10px;
  font-size: 11px;
}

.lead-form-compact .lead-placement-box.ant-checkbox-wrapper {
  align-items: center;
  padding: 10px 12px;
}

.lead-form-compact .lead-placement-box .ant-checkbox {
  flex: 0 0 auto;
  margin-top: 0;
}

.lead-form-compact .lead-placement-copy {
  align-self: center;
}

.lead-form-compact .lead-placement-title {
  font-size: 12px;
}

.lead-form-compact .lead-placement-desc {
  font-size: 10.5px;
}

.lead-form-compact .lead-submit.ant-btn-primary {
  height: 46px;
  font-size: 13.5px;
}

.lead-form-compact .lead-submit-note {
  font-size: 10px;
}

/* ------------------------------------------------------------------ */
/* Consult modal — navy poster + CEFR rail                            */
/* ------------------------------------------------------------------ */

.lead-modal .ant-modal-content,
.lead-modal .ant-modal-container {
  padding: 0;
  border-radius: 22px;
  overflow: hidden;
}

.lead-modal .ant-modal-container {
  border: 1px solid rgba(219, 231, 245, 0.9);
  box-shadow: 0 50px 100px -60px rgba(4, 12, 28, 0.9);
}

.lead-modal .ant-modal-content {
  border: 1px solid rgba(219, 231, 245, 0.9);
  box-shadow: 0 50px 100px -60px rgba(4, 12, 28, 0.9);
}

.lead-split {
  background: #f6faff;
}

.lead-poster {
  background: #0e1b36;
}

.lead-poster-tag {
  background: #1d4ed8;
  color: #ffffff;
}

.lead-poster-list li::before {
  background: #60a5fa;
  box-shadow: 0 0 0 3px rgba(96, 165, 250, 0.2);
}

.lead-poster h3.lead-poster-title {
  font-size: 25px;
}

.lead-poster .lead-poster-lead {
  color: rgba(219, 234, 254, 0.78);
}

.lead-poster-list li {
  color: rgba(226, 238, 255, 0.86);
}

.lead-poster-levels {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 24px;
}

.lead-poster-level {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 34px;
  border: 1px solid rgba(191, 219, 254, 0.32);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.06);
  color: #dbeafe;
  font-family: var(--ecms-font-display);
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.lead-poster-level.is-mid {
  border-color: rgba(147, 197, 253, 0.7);
  background: rgba(59, 130, 246, 0.28);
  color: #ffffff;
}

.lead-poster-level.is-top {
  border-color: transparent;
  background: #1d4ed8;
  color: #ffffff;
  box-shadow: 0 8px 18px -10px rgba(29, 78, 216, 0.8);
}

.lead-poster-rail {
  flex: 1;
  height: 2px;
  border-radius: 2px;
  background: rgba(147, 197, 253, 0.45);
}

.lead-poster-stamp {
  background: #ffffff;
  color: #0e1b36;
  box-shadow: 0 10px 20px -12px rgba(0, 0, 0, 0.6);
}

.lead-poster-foot {
  color: rgba(203, 222, 247, 0.58);
}

.lead-pane {
  background: #f6faff;
}

.lead-mobile-tag {
  background: #1d4ed8;
  color: #ffffff;
}

.lead-mobile-title {
  color: var(--ecms-ink);
}

/* ------------------------------------------------------------------ */
/* Success modal                                                      */
/* ------------------------------------------------------------------ */

.lead-success-modal .ant-modal-content,
.lead-success-modal .ant-modal-container {
  border-radius: 24px;
  padding: 30px 30px 22px;
}

.lead-success {
  text-align: center;
}

.lead-success-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: #1d4ed8;
  color: #ffffff;
  font-size: 30px;
  box-shadow:
    0 20px 34px -18px rgba(29, 78, 216, 0.8),
    inset 0 1px 0 rgba(255, 255, 255, 0.35);
}

h3.lead-success-title {
  margin: 16px 0 0 !important;
  color: var(--ecms-ink) !important;
  font-family: var(--ecms-font-display);
  font-size: 24px;
  letter-spacing: -0.02em;
}

.lead-success-lead {
  margin: 8px 0 0 !important;
  font-size: 13px;
}

.lead-success-card {
  display: grid;
  gap: 0;
  margin-top: 20px;
  padding: 6px 18px;
  border: 1px solid #dbe7f5;
  border-radius: 14px;
  background: #f7fbff;
  text-align: left;
}

.lead-success-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 0;
  border-bottom: 1px dashed #e0eaf7;
  color: #63748d;
  font-size: 12.5px;
}

.lead-success-row:last-child {
  border-bottom: 0;
}

.lead-success-row strong {
  max-width: 62%;
  color: var(--ecms-ink);
  font-size: 12.5px;
  font-weight: 700;
  text-align: right;
  word-break: break-word;
}

.lead-success-course {
  line-height: 1.45;
}

.lead-success-tag {
  padding: 10px 0 4px;
  border-top: 1px dashed #e0eaf7;
}

.lead-success-tag .ant-tag {
  border: 0 !important;
  border-radius: 999px;
  background: #e8f1ff !important;
  color: #1d4ed8 !important;
  font-size: 11px;
  font-weight: 700;
}

.lead-success-next {
  margin-top: 18px;
  padding: 14px 16px;
  border: 1px solid #dceafa;
  border-radius: 12px;
  background: #f2f7fd;
  text-align: left;
}

.lead-success-next-title {
  display: block;
  margin-bottom: 6px;
  color: #1d4ed8;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.lead-success-next .ant-typography {
  margin: 0 !important;
  color: #4b5c75;
  font-size: 12.5px;
  line-height: 1.6;
}

.lead-success-modal .ant-modal-footer .ant-btn-primary {
  height: 42px;
  padding: 0 22px;
  border: 0;
  border-radius: 10px;
  background: #1d4ed8;
  font-weight: 800;
}

/* ------------------------------------------------------------------ */
/* Floating consult button                                            */
/* ------------------------------------------------------------------ */

.floating-lead-btn.ant-btn-primary {
  border-color: rgba(255, 255, 255, 0.5) !important;
  background: #1e40af !important;
  color: #ffffff !important;
  box-shadow: 0 20px 38px -18px rgba(8, 20, 40, 0.8);
}

.floating-lead-btn.ant-btn-primary:not(:disabled):hover {
  color: #ffffff !important;
  background: #1d4ed8 !important;
}

/* ------------------------------------------------------------------ */
/* Responsive — refresh layer                                         */
/* ------------------------------------------------------------------ */

@media (max-width: 960px) {
  .public-header {
    height: auto;
    min-height: 68px;
    padding: 12px 22px;
    flex-wrap: wrap;
    gap: 10px 12px;
  }

  .public-header-nav {
    order: 3;
    width: 100%;
    overflow-x: auto;
    padding-bottom: 2px;
    scrollbar-width: none;
    -webkit-mask-image: linear-gradient(to right, #000 90%, transparent);
    mask-image: linear-gradient(to right, #000 90%, transparent);
  }

  .public-header-nav::-webkit-scrollbar {
    display: none;
  }

  .public-header-nav .public-header-link {
    flex: 0 0 auto;
    height: 34px;
    padding: 0 11px;
  }

  .public-footer-inner {
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
    gap: 36px 44px;
  }

  .public-footer-brand {
    grid-column: 1 / -1;
  }

  .public-footer-brand p {
    max-width: 560px;
  }

  .home-metrics-inner {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .home-metric:nth-child(3) {
    border-left: 0;
  }

  .home-metric:nth-child(1),
  .home-metric:nth-child(2) {
    border-bottom: 1px solid var(--ecms-line);
  }

  .class-rail {
    gap: 20px;
  }

  .route-track {
    gap: 14px;
  }

  .route-stop {
    padding: 22px 20px 24px;
  }

  .route-stop + .route-stop {
    padding-left: 20px;
  }

  .gate {
    padding: 44px 34px;
  }

  .lookup-alert {
    flex: 1 1 100%;
    max-width: none;
  }

  .lead-poster-levels {
    margin-top: 18px;
  }
}

@media (max-width: 900px) {
  .home-metrics {
    margin-top: 24px;
  }

  .route-track {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }

  .route-stop,
  .route-stop + .route-stop {
    padding: 22px 20px 24px;
  }

  .route-stop + .route-stop::before {
    display: none;
  }

  .route-index {
    position: static;
  }

  .levels-points {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 18px;
  }

  .lookup-head {
    gap: 14px;
  }

  .lookup-search {
    padding: 13px;
  }

  .gate {
    padding: 40px 30px;
  }

  .gate-actions {
    width: 100%;
  }
}

@media (max-width: 680px) {
  .public-header {
    padding: 10px 14px;
    gap: 8px 10px;
  }

  .public-header-brand img {
    width: 88px;
  }

  .public-header .header-login-btn {
    height: 36px;
    padding: 0 13px;
    font-size: 12.5px;
  }

  .public-header .language-switch {
    height: 36px;
    padding-inline: 11px;
    font-size: 13px;
  }

  .public-footer.ant-layout-footer {
    padding: 48px 20px 22px;
  }

  .public-footer-inner {
    grid-template-columns: minmax(0, 1fr);
    gap: 30px;
  }

  .public-footer-brand {
    grid-column: auto;
  }

  .public-footer-nav,
  .public-footer-contact {
    padding-top: 28px;
  }

  .public-footer-bottom {
    margin-top: 34px;
    justify-content: flex-start;
  }

  .home-metrics {
    margin-top: 18px;
    padding: 0 16px;
  }

  .home-metrics-inner {
    border-radius: 18px;
  }

  .home-metric {
    gap: 9px;
    padding: 14px 12px;
  }

  .home-metric-icon {
    width: 36px;
    height: 36px;
    border-radius: 11px;
    font-size: 15px;
  }

  .home-metric-copy strong {
    font-size: 17px;
  }

  .home-metric-copy span {
    font-size: 10.5px;
  }

  .stage-eyebrow {
    gap: 8px;
    padding: 6px 11px;
    font-size: 9.5px;
    letter-spacing: 0.09em;
  }

  .stage-actions-meta {
    gap: 6px 12px;
    font-size: 10.5px;
  }

  .section-eyebrow {
    font-size: 10.5px;
    letter-spacing: 0.13em;
  }

  .class-head {
    margin-bottom: 30px;
  }

  .route-section {
    padding-inline: 16px;
  }

  .levels-points {
    grid-template-columns: minmax(0, 1fr);
  }

  .levels-cta {
    width: 100%;
  }

  .home-lookup {
    padding: 8px 12px 64px;
  }

  .home-lookup > .lookup-card > .ant-card-body {
    padding: 24px 18px 26px;
  }

  .lookup-head {
    flex-direction: column;
    gap: 12px;
  }

  .lookup-icon {
    width: 44px;
    height: 44px;
    border-radius: 13px;
    font-size: 18px;
  }

  .lookup-search {
    padding: 11px;
    border-radius: 14px;
  }

  .home-lookup .lookup-search .lookup-input.ant-input-affix-wrapper {
    height: 48px;
    border-radius: 12px !important;
  }

  .home-lookup .lookup-search .lookup-submit.ant-btn-primary {
    height: 48px;
    padding: 0 20px;
    border-radius: 12px !important;
  }

  .lookup-hints {
    gap: 6px 12px;
  }

  .lookup-hints span {
    font-size: 10.5px;
  }

  .lookup-result .ant-card-body {
    padding: 15px 16px;
  }

  .lookup-result-main {
    min-width: 0;
  }

  .lookup-meta-sep {
    display: none;
  }

  .lookup-meta strong {
    display: block;
    margin-top: 2px;
  }

  .lookup-action--student.ant-btn {
    width: 100%;
  }

  .lookup-empty.ant-empty {
    padding: 26px 14px;
  }

  .gate {
    padding: 32px 20px;
    border-radius: 24px;
  }

  .lead-form-full .lead-form-intro {
    padding: 16px 16px;
    border-radius: 15px;
  }

  .lead-progress {
    gap: 7px;
    padding: 9px 10px;
  }

  .lead-progress-label {
    font-size: 10px;
  }

  .lead-section-hint {
    display: none;
  }

  .lead-placement-box.ant-checkbox-wrapper {
    padding: 11px 12px;
  }

  .lead-submit.ant-btn-primary {
    height: 48px;
    font-size: 13.5px;
  }

  .lead-success-modal .ant-modal-content {
    padding: 22px 18px 16px;
  }

  .lead-success-row {
    flex-direction: column;
    gap: 3px;
  }

  .lead-success-row strong {
    max-width: 100%;
    text-align: left;
  }

  .lead-success-icon {
    width: 54px;
    height: 54px;
    font-size: 25px;
  }

  h3.lead-success-title {
    font-size: 20px;
  }
}

@media (max-width: 420px) {
  .public-header-actions {
    gap: 6px !important;
  }

  .public-header .header-login-btn {
    padding: 0 10px;
    font-size: 11.5px;
  }

  .stage-actions .ant-btn {
    font-size: 14.5px;
  }

  .home-metric {
    padding: 12px 10px;
  }

  .home-metric-copy strong {
    font-size: 15.5px;
  }

  .home-metric-copy span {
    font-size: 10px;
  }

  .lead-progress-label {
    white-space: normal;
  }
}

/* ------------------------------------------------------------------ */
/* Reduced motion — refresh layer                                     */
/* ------------------------------------------------------------------ */

@media (prefers-reduced-motion: reduce) {
  .home-metric-icon,
  .class-pass,
  .class-pass-media img,
  .route-stop,
  .level-step,
  .wall-note,
  .lookup-result.ant-card,
  .lead-progress-num,
  .lead-submit,
  .lead-submit-arrow,
  .stage-cta-arrow {
    transition: none !important;
  }

  .route-stop:hover,
  .level-step:hover,
  .public-home .stage-cta-primary.ant-btn-primary:not(:disabled):hover,
  .lead-submit.ant-btn-primary:not(:disabled):hover {
    transform: none !important;
  }
}

/* Final homepage refinements */
.wall-notes {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  align-items: stretch;
  gap: 20px;
}

.wall-note--1 {
  background: #ffffff;
}

.wall-note--2 {
  margin-top: 0;
  background: #1e40af;
  color: #ffffff;
  padding-top: 28px;
  transform: translateY(16px) rotate(1.2deg);
}

.wall-note--2 .wall-note-desc {
  color: rgba(255, 255, 255, 0.9) !important;
}

.wall-note--3 {
  margin-top: 0;
  background: #facc15;
  padding-top: 28px;
  transform: rotate(-1deg);
}

.wall-note--4 {
  grid-column: auto;
  background: #0f5b52;
  padding: 28px 24px 24px;
  transform: translateY(12px) rotate(0.8deg);
}

.gate-section {
  padding-top: 48px;
}

.lead-modal {
  max-width: calc(100vw - 24px);
}

.lead-form-only {
  padding: 28px 30px 24px;
  background: #f6faff;
}

.lead-form-only .lead-section-label {
  margin: 4px 0 10px;
  color: #172b4d;
  font-size: 14px;
  font-weight: 800;
}

.lead-form-only .lead-section-label--secondary {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #d8e3f0;
}

.lead-form-compact .lead-placement-desc,
.lead-form-compact .lead-submit-note {
  display: none;
}

@media (max-width: 680px) {
  .wall-notes {
    grid-template-columns: minmax(0, 1fr);
  }

  .gate-section {
    padding: 32px 12px 64px;
  }

  .lead-form-only {
    padding: 24px 16px 18px;
  }

  .lead-form-pair {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 1024px) {
  .wall-notes {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .wall-note--2 {
    transform: rotate(1.2deg);
  }

  .wall-note--4 {
    grid-column: auto;
    transform: rotate(0.8deg);
  }
}

@media (max-width: 680px) {
  .wall-notes {
    grid-template-columns: minmax(0, 1fr);
  }

  .wall-note--2,
  .wall-note--3,
  .wall-note--4 {
    grid-column: auto;
    transform: none;
  }
}

/* Keep public primary actions on the same hover blue despite shared button rules. */
.public-home .lookup-empty-copy .ant-btn.ant-btn-primary:not(:disabled):hover,
.public-home .floating-lead-btn.ant-btn-primary:not(:disabled):hover,
.public-home .lead-submit.ant-btn-primary:not(:disabled):hover {
  border-color: #1d4ed8 !important;
  background: #1d4ed8 !important;
  color: #ffffff !important;
}


/* Placement route — flat three-step layout from the supplied reference. */
.route-section {
  background: #0a1830;
}

.route-section::after {
  display: block;
}

h2.route-title {
  color: #f4f9ff !important;
}

.route-lead {
  color: rgba(219, 234, 254, 0.78) !important;
}

.route-track {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 72px;
  margin-top: 46px;
}

.route-stop,
.route-stop:hover {
  position: relative;
  min-height: 0;
  padding: 0 32px 0 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  transform: none;
}

.route-connector {
  position: absolute;
  z-index: 3;
  top: 50%;
  right: -78px;
  width: 78px;
  height: 56px;
  overflow: visible;
  transform: translateY(-50%);
  pointer-events: none;
}

.route-connector path {
  fill: none;
  stroke: #bfdbfe;
  stroke-width: 2.5;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 4 6;
}

.route-connector .route-connector-arrow {
  stroke-dasharray: none;
}

.route-stop + .route-stop {
  padding-left: 50px;
}

.route-stop + .route-stop::before {
  display: block;
  top: 30px;
  left: 0;
  width: 40px;
  border-top: 2px dashed rgba(191, 219, 254, 0.38);
}

.route-index,
.route-stop:nth-child(n) .route-index {
  width: 60px;
  height: 60px;
  border: 1px solid rgba(191, 219, 254, 0.28);
  background: rgba(59, 130, 246, 0.2);
  color: #dbeafe;
  font-size: 20px;
}

.route-stop-copy {
  margin-top: 0;
}

.route-stop-title {
  margin-top: 0;
  color: #f1f7ff;
  font-size: 18px;
  line-height: 1.5;
}

.route-stop-desc {
  margin: 10px 0 0 !important;
  color: #b9c8dc !important;
  font-size: 14.5px;
  font-weight: 400;
  line-height: 1.7;
}

@media (max-width: 900px) {
  .route-track {
    grid-template-columns: minmax(0, 1fr);
    gap: 28px;
    margin-top: 32px;
  }

  .route-stop,
  .route-stop + .route-stop,
  .route-stop:hover {
    padding: 0;
  }

  .route-stop + .route-stop::before {
    display: none;
  }
}

.route-section.home-emphasis-section { background: #1d4ed8; }
.route-section.home-emphasis-section::after { border-color: rgba(219, 234, 254, 0.22); }
.route-section.home-emphasis-section h2.route-title { color: #ffffff !important; }
.route-section.home-emphasis-section .route-lead { color: rgba(239, 246, 255, 0.9) !important; }

.route-section.home-emphasis-section .route-stop,
.route-section.home-emphasis-section .route-stop:hover {
  min-height: 100%;
  padding: 26px 24px 28px;
  border: 1px solid rgba(255, 255, 255, 0.78);
  border-radius: 20px;
  background: #ffffff;
  box-shadow: 0 20px 42px -30px rgba(9, 36, 107, 0.6);
  transform: none;
}

.route-section.home-emphasis-section .route-stop:hover {
  transform: translateY(-4px);
  box-shadow: 0 26px 46px -30px rgba(9, 36, 107, 0.68);
}

.route-section.home-emphasis-section .route-index,
.route-section.home-emphasis-section .route-stop:nth-child(n) .route-index {
  width: 48px;
  height: 48px;
  border: 0;
  background: #dbeafe;
  color: #1d4ed8;
  font-size: 17px;
}

.route-section.home-emphasis-section .route-stop-title { color: #142b55; font-size: 17px; }
.route-section.home-emphasis-section .route-stop-desc { color: #53647d !important; }
.route-section.home-emphasis-section .route-stop + .route-stop::before { display: none; }

@media (max-width: 900px) {
  .route-section.home-emphasis-section .route-track { grid-template-columns: minmax(0, 1fr); gap: 72px; }
  .route-section.home-emphasis-section .route-stop,
  .route-section.home-emphasis-section .route-stop + .route-stop,
  .route-section.home-emphasis-section .route-stop:hover { padding: 24px; }
  .route-section.home-emphasis-section .route-stop + .route-stop::before { display: none; }

  .route-section.home-emphasis-section .route-connector {
    top: auto;
    right: auto;
    bottom: -64px;
    left: 50%;
    transform: translateX(-50%) rotate(90deg);
  }
}

@media (max-width: 680px) {
  .route-section.home-emphasis-section { padding: 64px 18px; }
}

/* Compact welcome poster */
.home-welcome-modal {
  max-width: calc(100vw - 28px);
}

.home-welcome-modal .ant-modal-content {
  max-height: calc(100vh - 24px);
  padding: 0;
  overflow: visible;
  border-radius: 32px;
  background: transparent;
  box-shadow: none;
}

.home-welcome {
  position: relative;
  padding: 10px;
  overflow: visible;
  border-radius: 32px;
  background: transparent;
}

.home-welcome-close {
  position: absolute;
  z-index: 2;
  top: 0;
  right: 0;
  display: inline-flex;
  width: 42px;
  height: 42px;
  align-items: center;
  justify-content: center;
  border: 2px solid #ffffff;
  border-radius: 50%;
  background: #f3f4f6;
  color: #4b5563;
  font-size: 17px;
  cursor: pointer;
  transform: translate(24%, -24%);
}

.home-welcome-close:hover {
  background: #ffffff;
  color: #1d4ed8;
}

.home-welcome-close:focus-visible {
  outline: 3px solid #facc15;
  outline-offset: 3px;
}

.home-welcome-copy {
  padding: 22px 24px 24px;
  background: #1d4ed8;
  color: #ffffff;
  text-align: center;
}

.home-welcome-kicker {
  display: block;
  margin-bottom: 7px;
  color: #dbeafe;
  font-size: 9px;
  font-weight: 900;
  letter-spacing: 0.16em;
}

h2.home-welcome-title {
  margin: 0 !important;
  color: #ffffff !important;
  font-family: var(--ecms-font-display);
  font-size: 28px;
  font-weight: 900;
  line-height: 1.12;
  letter-spacing: -0.03em;
}

.home-welcome-lead {
  margin: 9px 0 15px !important;
  color: rgba(255, 255, 255, 0.88) !important;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.5;
}

.home-welcome-cta.ant-btn {
  height: 42px;
  padding: 0 20px;
  border: 0;
  border-radius: 999px;
  background: #ffffff;
  color: #1d4ed8;
  font-size: 13px;
  font-weight: 900;
  box-shadow: 0 10px 24px -16px rgba(7, 24, 67, 0.72);
}

.home-welcome-cta.ant-btn:hover {
  background: #eff6ff !important;
  color: #173575 !important;
  transform: translateY(-1px);
}

@media (max-width: 520px) {
  .home-welcome-copy { padding: 20px 16px 22px; }
  h2.home-welcome-title { font-size: 24px; }
}

/* Compact, image-free first-visit welcome panel */
.home-welcome-modal {
  max-width: calc(100vw - 40px);
}

.home-welcome-modal .ant-modal-content {
  max-height: calc(100vh - 40px);
  overflow: hidden;
  border-radius: 32px !important;
  background: #ffffff !important;
  box-shadow: none !important;
}

.home-welcome-modal .ant-modal-container,
.home-welcome-modal .ant-modal-content,
.home-welcome-modal .ant-modal-body {
  padding: 0 !important;
  border: 0 !important;
  border-radius: 32px !important;
  overflow: hidden;
  background: #ffffff !important;
  box-shadow: none !important;
}

.home-welcome {
  padding: 0;
  overflow: visible;
  border-radius: 32px;
  background: #ffffff;
}

.home-welcome-poster {
  position: relative;
  display: flex;
  min-height: 0;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 0;
  border-radius: 32px;
  background: #ffffff;
  box-shadow: 0 24px 70px -32px rgba(7, 24, 67, 0.58);
  isolation: isolate;
}

.home-welcome-poster::before,
.home-welcome-poster::after {
  position: absolute;
  z-index: -1;
  border-radius: 50%;
  content: '';
}

.home-welcome-poster::before {
  top: -118px;
  right: -66px;
  width: 250px;
  height: 250px;
  border: 1px solid rgba(29, 78, 216, 0.12);
  box-shadow: 0 0 0 18px rgba(29, 78, 216, 0.045), 0 0 0 38px rgba(29, 78, 216, 0.025);
}

.home-welcome-poster::after {
  bottom: -95px;
  left: -50px;
  width: 180px;
  height: 180px;
  background: rgba(29, 78, 216, 0.07);
}

.home-welcome-copy {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: 46px 42px 44px;
  background: transparent;
  color: #172554;
  text-align: center;
}

.home-welcome-emblem {
  display: inline-flex;
  width: 136px;
  height: 54px;
  align-items: center;
  justify-content: center;
  margin-bottom: 22px;
  border: 1px solid #e5edfb;
  border-radius: 16px;
  background: #ffffff;
  box-shadow: 0 12px 24px rgba(23, 53, 117, 0.12);
}

.home-welcome-emblem img {
  display: block;
  width: 108px;
  height: auto;
}

.home-welcome-kicker {
  margin-bottom: 12px;
  padding: 7px 12px;
  border-radius: 999px;
  background: #eaf2ff;
  color: #173575;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.15em;
}

h2.home-welcome-title {
  color: #172554 !important;
  font-size: clamp(29px, 5vw, 38px);
  line-height: 1.16;
  letter-spacing: -0.035em;
}

.home-welcome-title span {
  display: block;
  white-space: normal;
}

.home-welcome-cta.ant-btn {
  height: 46px;
  margin-top: 28px;
  padding: 0 22px;
  border: 0;
  background: #1d4ed8;
  color: #ffffff;
  font-size: 14px;
}

.home-welcome-cta.ant-btn:hover {
  background: #173575 !important;
  color: #ffffff !important;
}

.home-welcome-close {
  top: 12px;
  right: 12px;
  width: 38px;
  height: 38px;
  border: 1px solid rgba(23, 37, 84, 0.12);
  background: rgba(255, 255, 255, 0.72);
  transform: none;
}

@media (max-width: 620px) {
  .home-welcome-modal {
    width: calc(100vw - 36px) !important;
    max-width: calc(100vw - 36px);
  }

  .home-welcome-modal .ant-modal-content {
    max-height: calc(100vh - 32px);
  }

  .home-welcome-poster {
    min-height: 0;
    border-radius: 24px;
  }

  .home-welcome-modal .ant-modal-container,
  .home-welcome-modal .ant-modal-content,
  .home-welcome-modal .ant-modal-body {
    border-radius: 24px !important;
  }

  .home-welcome-copy {
    padding: 46px 24px 34px;
  }

  .home-welcome-emblem {
    width: 128px;
    height: 50px;
    margin-bottom: 18px;
  }

  .home-welcome-emblem img {
    width: 100px;
  }

  .home-welcome-kicker {
    margin-bottom: 11px;
  }

  h2.home-welcome-title {
    font-size: clamp(23px, 7vw, 28px);
  }

  .home-welcome-cta.ant-btn {
    margin-top: 20px;
  }
}

/* Small decorative stars across the public home sections ------------- */
.home-sparkles {
  position: absolute;
  z-index: 0;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.home-sparkle {
  position: absolute;
  display: block;
  line-height: 1;
  filter: drop-shadow(0 3px 5px rgba(20, 43, 85, 0.14));
  opacity: 0.78;
}

.home-sparkle--one {
  top: 9%;
  left: 5%;
  color: #fb7185;
  font-size: 21px;
  transform: rotate(-12deg);
}

.home-sparkle--two {
  top: 36%;
  right: 5%;
  color: #f4b942;
  font-size: 19px;
  transform: rotate(9deg);
}

.home-sparkle--three {
  bottom: 10%;
  left: 17%;
  color: #0f9f88;
  font-size: 18px;
  transform: rotate(8deg);
}

.home-sparkle--four {
  right: 20%;
  bottom: 19%;
  color: #3b82f6;
  font-size: 22px;
  transform: rotate(-8deg);
}

.home-sparkles--dark .home-sparkle--one { color: #fda4af; }
.home-sparkles--dark .home-sparkle--two { color: #facc15; }
.home-sparkles--dark .home-sparkle--three { color: #5eead4; }
.home-sparkles--dark .home-sparkle--four { color: #bfdbfe; }

.home-education-icon {
  position: absolute;
  z-index: 0;
  display: grid;
  width: 46px;
  height: 46px;
  place-items: center;
  border: 1px solid rgba(255, 255, 255, 0.88);
  border-radius: 15px;
  background: rgba(255, 255, 255, 0.84);
  box-shadow: 0 10px 22px rgba(20, 43, 85, 0.12);
  font-size: 24px;
  line-height: 1;
  pointer-events: none;
  transform: rotate(7deg);
}

.home-education-icon--book {
  top: 12%;
  right: 5%;
}

.home-education-icon--pencil {
  top: 10%;
  right: 5%;
  transform: rotate(-8deg);
}

.home-education-icon--cap {
  top: 13%;
  right: 4%;
  transform: rotate(6deg);
}

.class-section,
.levels-section,
.home-lookup,
.wall-section {
  position: relative;
  isolation: isolate;
}

.class-head,
.class-rail,
.class-empty,
.levels-inner,
.home-lookup > :not(.home-sparkles),
.wall-inner {
  position: relative;
  z-index: 1;
}

.levels-inner,
.wall-inner { z-index: 1; }

@media (max-width: 620px) {
  .home-sparkle--one { left: 3%; font-size: 17px; }
  .home-sparkle--two { right: 3%; font-size: 16px; }
  .home-sparkle--three { left: 10%; font-size: 15px; }
  .home-sparkle--four { right: 12%; font-size: 19px; }

  .home-education-icon {
    width: 38px;
    height: 38px;
    border-radius: 12px;
    font-size: 20px;
  }

  .home-education-icon--book,
  .home-education-icon--pencil,
  .home-education-icon--cap {
    top: 6%;
    right: 4%;
  }
}

/* Registration modal: calm editorial panel with small, colorful sparkles. */
.lead-modal .lead-modal-split {
  grid-template-columns: 320px minmax(0, 1fr);
  min-height: 520px;
  background: #ffffff;
}

.lead-modal .lead-modal-poster {
  display: flex;
  gap: 0;
  padding: 30px 28px 24px;
  color: #172b4d;
  background-color: #f4f8ff;
  background-image:
    linear-gradient(rgba(37, 91, 220, 0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(37, 91, 220, 0.035) 1px, transparent 1px),
    radial-gradient(circle at 14% 14%, #ffffff 0, #f4f8ff 52%, #edf4ff 100%);
  background-size: 22px 22px, 22px 22px, auto;
  animation: none;
}

.lead-modal .lead-modal-poster::after {
  left: auto;
  right: -112px;
  bottom: -116px;
  width: 270px;
  height: 270px;
  border: 1px dashed rgba(37, 91, 220, 0.2);
  animation: none;
}

.lead-modal-brand,
.lead-modal-copy,
.lead-modal-note,
.lead-modal-footer {
  position: relative;
  z-index: 1;
}

.lead-modal-brand {
  display: inline-flex;
  align-items: center;
  min-height: 42px;
}

.lead-modal-wordmark {
  display: block;
  width: 136px;
  height: auto;
}

.lead-modal-copy {
  margin-top: 66px;
}

.lead-modal .lead-poster-tag {
  height: 25px;
  padding: 0 11px;
  color: #2454d7;
  background: #e2edff;
  font-size: 10px;
  letter-spacing: 0.08em;
}

.lead-modal .lead-poster h3.lead-poster-title {
  max-width: 260px;
  margin: 18px 0 12px !important;
  color: #172b4d !important;
  font-size: 28px;
  line-height: 1.2;
  letter-spacing: -0.035em;
}

.lead-modal .lead-poster-title span {
  color: #2454d7;
}

.lead-modal .lead-poster .lead-poster-lead {
  max-width: 245px;
  color: #5c6b83;
  font-size: 13.5px;
  line-height: 1.65;
}

.lead-modal-sparkle {
  position: absolute;
  z-index: 1;
  line-height: 1;
  pointer-events: none;
}

.lead-modal-sparkle--one {
  top: 92px;
  right: 38px;
  color: #f1b52b;
  font-size: 25px;
  transform: rotate(12deg);
}

.lead-modal-sparkle--two {
  top: 183px;
  right: 25px;
  color: #e87979;
  font-size: 22px;
  transform: rotate(-14deg);
}

.lead-modal-sparkle--three {
  right: 66px;
  bottom: 112px;
  color: #27a995;
  font-size: 18px;
}

.lead-modal-sparkle--four {
  left: 25px;
  bottom: 183px;
  color: #67a5ff;
  font-size: 23px;
  transform: rotate(18deg);
}

.lead-modal-note {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 206px;
  min-height: 74px;
  margin: auto 0 18px 16px;
  padding: 14px 16px;
  border: 1px solid rgba(202, 218, 242, 0.8);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.9);
  box-shadow: 0 14px 32px rgba(35, 70, 128, 0.08);
  transform: rotate(-3deg);
}

.lead-modal-note-star {
  color: #f1b52b;
  font-size: 24px;
}

.lead-modal-note-lines {
  display: grid;
  flex: 1;
  gap: 6px;
}

.lead-modal-note-lines i {
  display: block;
  height: 5px;
  border-radius: 5px;
  background: #dce8fb;
}

.lead-modal-note-lines i:first-child {
  width: 82%;
  background: #9dbcf5;
}

.lead-modal-note-lines i:last-child {
  width: 58%;
}

.lead-modal-note-dot {
  width: 10px;
  height: 10px;
  align-self: flex-start;
  border-radius: 50%;
  background: #e87979;
}

.lead-modal .lead-modal-footer {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 13px 0 0;
  border-top: 1px solid rgba(96, 126, 174, 0.18);
  color: #687991;
  font-size: 11px;
}

.lead-modal-footer-star {
  color: #27a995;
  font-size: 16px;
}

.lead-modal .lead-modal-form {
  min-width: 0;
  padding: 34px 34px 24px;
  background: #ffffff;
}

@media (max-width: 900px) {
  .lead-modal .lead-modal-split {
    grid-template-columns: minmax(0, 1fr);
    min-height: 0;
  }

  .lead-modal .lead-modal-poster {
    display: none;
  }

  .lead-modal .lead-modal-form {
    padding: 28px 26px 20px;
  }
}

@media (max-width: 680px) {
  .lead-modal .lead-modal-form {
    padding: 24px 18px 18px;
  }
}

/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/* Landing pages - editorial template system                           */
/* ------------------------------------------------------------------ */

.lp-page {
  color: var(--ecms-ink);
  background: var(--ecms-cream);
  font-family: var(--ecms-font-body);
  padding-bottom: 0;
}

/* Keep the whole editorial template on the ECMS typeface (AntD components
   otherwise fall back to its own system font stack). */
.lp-page .ant-typography,
.lp-page .ant-card,
.lp-page .ant-collapse,
.lp-page .ant-btn,
.lp-page .ant-input,
.lp-page .ant-input-affix-wrapper,
.lp-page .ant-select,
.lp-page .ant-select-selector,
.lp-page .ant-form-item-label > label,
.lp-page .ant-form-item-explain,
.lp-page .ant-radio-wrapper,
.lp-page .ant-checkbox-wrapper,
.lp-page .ant-picker {
  font-family: var(--ecms-font-body);
}

.lp-shell {
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px;
}

/* Hero */
.lp-hero {
  position: relative;
  margin: 0;
  padding: 58px 24px 64px;
  border-radius: 0;
  background: #2563eb;
  color: #fff;
  overflow: hidden;
}

.lp-hero::before {
  content: '';
  position: absolute;
  top: -160px;
  right: -100px;
  width: 460px;
  height: 460px;
  border: 2px dashed rgba(219, 234, 254, 0.25);
  border-radius: 50%;
  pointer-events: none;
}

.lp-hero::after {
  content: '';
  position: absolute;
  bottom: -180px;
  left: -90px;
  width: 360px;
  height: 360px;
  background: radial-gradient(circle, rgba(96, 165, 250, 0.2) 0%, rgba(96, 165, 250, 0) 70%);
  pointer-events: none;
}

.lp-hero-inner {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  gap: 44px;
  align-items: center;
  max-width: 1280px;
  margin: 0 auto;
}

.lp-hero-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 6px 12px;
  border: 1px solid rgba(219, 234, 254, 0.28);
  border-radius: 999px;
  color: #bfdbfe;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  background: rgba(255, 255, 255, 0.05);
}

.lp-hero-title.ant-typography {
  margin: 22px 0 0 !important;
  color: #fff !important;
  font-family: var(--ecms-font-display);
  font-size: clamp(32px, 4.2vw, 58px);
  font-weight: 700;
  line-height: 1.16;
  letter-spacing: -0.015em;
  max-width: 720px;
}

.lp-hero--pricing .lp-hero-title.ant-typography,
.lp-hero--contact .lp-hero-title.ant-typography {
  margin-top: 0 !important;
}

.lp-highlight {
  color: #fff;
  box-shadow: inset 0 -0.26em 0 rgba(14, 27, 54, 0.38);
  border-radius: 2px;
  padding: 0 2px;
}

.lp-hero-lead.ant-typography {
  margin: 22px 0 0 !important;
  color: #f2f7fd !important;
  font-size: 17px;
  font-weight: 500;
  line-height: 1.8;
  max-width: 58ch;
}

.lp-hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 30px;
}

.lp-hero-actions .ant-btn,
.lp-hero-actions a.ant-btn {
  height: 52px;
  padding: 0 26px;
  border-radius: 14px;
  font-size: 15px;
  font-weight: 800;
  box-shadow: none;
}

.lp-hero-actions a.ant-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  text-decoration: none;
}

.lp-btn-primary.ant-btn,
.lp-hero-actions .ant-btn-primary {
  background: #fff !important;
  border-color: #fff !important;
  color: var(--ecms-ink) !important;
}

.lp-btn-primary.ant-btn:hover,
.lp-hero-actions .ant-btn-primary:hover {
  background: #dbeafe !important;
  border-color: #dbeafe !important;
  color: var(--ecms-ink) !important;
}

.lp-btn-ghost.ant-btn,
a.lp-btn-ghost.ant-btn {
  border: 1px solid rgba(219, 234, 254, 0.35) !important;
  background: transparent !important;
  color: #fff !important;
}

.lp-btn-ghost.ant-btn:hover,
a.lp-btn-ghost.ant-btn:hover {
  border-color: #fff !important;
  background: rgba(255, 255, 255, 0.1) !important;
  color: #fff !important;
}

.lp-hero-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 22px;
  margin: 32px 0 0;
  padding: 22px 0 0;
  border-top: 1px solid rgba(219, 234, 254, 0.24);
  list-style: none;
}

.lp-hero-facts li {
  color: #dbeafe;
  font-size: 13.5px;
  font-weight: 700;
}

.lp-hero-facts .anticon {
  color: #93c5fd;
  margin-right: 7px;
}

/* Hero collage */
.lp-hero-art {
  position: relative;
  min-height: 440px;
}

.lp-hero-art::before {
  content: '';
  position: absolute;
  inset: 6% 4% 4% 8%;
  border: 2px dashed rgba(219, 234, 254, 0.3);
  border-radius: 50%;
  transform: rotate(-10deg);
}

.lp-art-card {
  position: absolute;
  border-radius: 24px;
  background: #fff;
  color: var(--ecms-ink);
  box-shadow: 18px 28px 60px -34px rgba(2, 6, 23, 0.75);
}

.lp-art-photo {
  inset: 36px 30px 140px 20px;
  padding: 10px;
  transform: rotate(-2.5deg);
}

.lp-art-photo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 16px;
}

.lp-art-note {
  right: -6px;
  top: 8px;
  max-width: 220px;
  padding: 16px 18px;
  transform: rotate(3deg);
  border-top: 16px solid #dbeafe;
}

.lp-art-note strong {
  display: block;
  font-size: 27px;
  line-height: 1;
  color: var(--ecms-coral);
}

.lp-art-note span {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  font-weight: 800;
  line-height: 1.4;
  color: var(--ecms-ink-soft);
}

.lp-art-chip {
  left: -8px;
  bottom: 18px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 13px 18px;
  transform: rotate(2deg);
  font-size: 13.5px;
  font-weight: 800;
}

.lp-art-chip .anticon {
  color: var(--ecms-coral);
  font-size: 20px;
}

.lp-art-sticker {
  position: absolute;
  z-index: 3;
  right: 18px;
  bottom: 0;
  width: 96px;
  height: 96px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #dbeafe;
  color: var(--ecms-ink);
  transform: rotate(9deg);
  font-size: 12px;
  font-weight: 800;
  text-align: center;
  line-height: 1.35;
}

.lp-art-sticker b {
  font-size: 22px;
  color: var(--ecms-coral);
}

.lp-hero-frame-ornaments {
  position: absolute;
  z-index: 0;
  inset: 0;
  pointer-events: none;
}

.lp-frame-ornament {
  position: absolute;
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border: 1px solid transparent;
  border-radius: 15px;
  font-size: 20px;
  transform: rotate(-8deg);
}

.lp-frame-ornament--northwest {
  top: 7%;
  left: 3.5%;
  border-color: #fef08a;
  background: #facc15;
  color: #1d4ed8;
  box-shadow: 0 6px 14px rgba(146, 64, 14, 0.24);
  transform: rotate(-12deg);
}

.lp-frame-ornament--northeast {
  top: 7%;
  right: 3.5%;
  border-color: #fda4af;
  background: #fb7185;
  color: #fff;
  box-shadow: 0 6px 14px rgba(136, 19, 55, 0.24);
  transform: rotate(9deg);
}

.lp-frame-ornament--southwest {
  bottom: 8%;
  left: 3.5%;
  border-color: #99f6e4;
  background: #2dd4bf;
  color: #115e59;
  box-shadow: 0 6px 14px rgba(15, 118, 110, 0.24);
  transform: rotate(8deg);
}

.lp-frame-ornament--southeast {
  right: 3.5%;
  bottom: 8%;
  border-color: #ddd6fe;
  background: #a78bfa;
  color: #fff;
  box-shadow: 0 6px 14px rgba(76, 29, 149, 0.24);
  transform: rotate(-8deg);
}

/* Gentle floating motion for the hero collage */
@keyframes lp-ring-spin {
  from { transform: rotate(-10deg); }
  to { transform: rotate(350deg); }
}

@keyframes lp-photo-float {
  0%, 100% { transform: rotate(-2.5deg) translateY(0); }
  50% { transform: rotate(-1.6deg) translateY(-7px); }
}

@keyframes lp-image-breathe {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.035); }
}

@keyframes lp-note-float {
  0%, 100% { transform: rotate(3deg) translateY(0); }
  50% { transform: rotate(2.2deg) translateY(-9px); }
}

@keyframes lp-chip-float {
  0%, 100% { transform: rotate(2deg) translateY(0); }
  50% { transform: rotate(2.8deg) translateY(7px); }
}

@keyframes lp-sticker-float {
  0%, 100% { transform: rotate(9deg) scale(1); }
  50% { transform: rotate(11deg) scale(1.05); }
}

.lp-hero-art::before {
  animation: lp-ring-spin 46s linear infinite;
}

.lp-art-photo {
  animation: lp-photo-float 9s ease-in-out infinite;
  will-change: transform;
}

.lp-art-photo img {
  animation: lp-image-breathe 16s ease-in-out infinite;
  transform-origin: 50% 50%;
  will-change: transform;
}

.lp-art-note {
  animation: lp-note-float 7.5s ease-in-out infinite;
  animation-delay: .4s;
  will-change: transform;
}

.lp-art-chip {
  animation: lp-chip-float 8.5s ease-in-out infinite;
  animation-delay: .9s;
  will-change: transform;
}

.lp-art-sticker {
  animation: lp-sticker-float 6.5s ease-in-out infinite;
  animation-delay: .2s;
  will-change: transform;
}

/* Sticky ticker */
.lp-ticker {
  margin: 24px 24px 0;
  padding: 14px 0;
  border-radius: 999px;
  background: #fff;
  border: 1px solid var(--ecms-line);
  overflow: hidden;
  white-space: nowrap;
}

.lp-ticker-track {
  display: flex;
  gap: 34px;
  width: max-content;
  animation: lp-marquee 26s linear infinite;
}

.lp-ticker-group {
  display: flex;
  gap: 34px;
}

.lp-ticker-item {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  color: var(--ecms-ink);
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.02em;
}

.lp-ticker-star {
  color: #60a5fa;
  font-size: 16px;
}

@keyframes lp-marquee {
  from { transform: translateX(0); }
  to { transform: translateX(-50%); }
}

/* Section frame */
.lp-section {
  margin-top: 72px;
}

.lp-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 28px;
  margin-bottom: 32px;
}

.lp-section-head--center {
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.lp-section-kicker {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  color: var(--ecms-coral);
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.lp-section-kicker::before {
  content: '';
  width: 26px;
  height: 2px;
  background: currentColor;
}

.lp-section-head--center .lp-section-kicker::before,
.lp-section-head--center .lp-section-kicker::after {
  content: '';
  width: 26px;
  height: 2px;
  background: currentColor;
}

.lp-section-title.ant-typography {
  margin: 0 !important;
  font-family: var(--ecms-font-display);
  font-size: clamp(30px, 3.2vw, 42px);
  font-weight: 700;
  line-height: 1.18;
  letter-spacing: -0.02em;
}

.lp-section-desc.ant-typography {
  margin: 12px 0 0 !important;
  max-width: 640px;
  color: var(--ecms-ink-soft);
  font-size: 16px;
  line-height: 1.75;
}

.lp-section-link.ant-btn {
  color: var(--ecms-ink);
  font-weight: 800;
  padding: 0;
}

/* Cards */
.lp-card {
  position: relative;
  background: #fff;
  border: 1px solid var(--ecms-line);
  border-radius: 24px;
  box-shadow: var(--ecms-shadow);
}

/* Pricing cards */
.lp-pricing-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 22px;
  align-items: stretch;
}

.lp-plan {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 28px 26px 26px;
  transition: transform .28s ease, box-shadow .28s ease;
}

.lp-plan:hover {
  transform: translateY(-8px);
}

.lp-plan--featured {
  border: 2px solid var(--ecms-coral);
  box-shadow: 0 24px 50px -26px rgba(29, 78, 216, 0.45);
}

.lp-plan-ribbon {
  position: absolute;
  top: 18px;
  right: -46px;
  width: 170px;
  padding: 5px 0;
  background: var(--ecms-coral);
  color: #fff;
  font-size: 11px;
  font-weight: 800;
  text-align: center;
  transform: rotate(38deg);
}

.lp-plan-index {
  font-family: var(--ecms-font-display);
  font-size: 13px;
  font-weight: 800;
  color: #93c5fd;
  letter-spacing: 0.08em;
}

.lp-plan-name.ant-typography {
  margin: 8px 0 4px !important;
  font-size: 26px;
  line-height: 1.15;
  letter-spacing: -0.02em;
}

.lp-plan-sub {
  display: block;
  color: var(--ecms-ink-soft);
  font-size: 13px;
  font-weight: 700;
}

.lp-plan-price {
  margin: 24px 0 6px;
  font-family: var(--ecms-font-display);
  font-size: 36px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.03em;
  color: var(--ecms-ink);
}

.lp-plan-price span {
  color: var(--ecms-ink-soft);
  font-family: var(--ecms-font-body);
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0;
}

.lp-plan-desc.ant-typography {
  margin: 0 !important;
  color: var(--ecms-ink-soft);
  font-size: 14px;
  line-height: 1.7;
}

.lp-plan-divider {
  height: 1px;
  margin: 22px 0;
  background: var(--ecms-line);
}

.lp-plan-features {
  list-style: none;
  padding: 0;
  margin: 0 0 26px;
  display: flex;
  flex-direction: column;
  gap: 11px;
  flex: 1;
}

.lp-plan-features li {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  font-size: 14px;
  line-height: 1.6;
  color: var(--ecms-ink);
}

.lp-plan-features .anticon {
  color: var(--ecms-coral);
  margin-top: 3px;
  flex-shrink: 0;
}

.lp-plan .ant-btn {
  height: 46px;
  border-radius: 12px;
  font-weight: 800;
  box-shadow: none;
}

.lp-plan .lp-btn-outline {
  border-color: rgba(24, 39, 65, .35) !important;
  color: var(--ecms-ink) !important;
}

.lp-plan .lp-plan-btn-primary.ant-btn,
.lp-plan-btn-primary.ant-btn {
  background: var(--ecms-coral) !important;
  border-color: var(--ecms-coral) !important;
  color: #fff !important;
}

.lp-plan .lp-plan-btn-primary.ant-btn:hover,
.lp-plan-btn-primary.ant-btn:hover {
  background: var(--ecms-coral-bright) !important;
  border-color: var(--ecms-coral-bright) !important;
  color: #fff !important;
}

/* Value notes */
.lp-notes {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
  margin-bottom: 20px;
}

.lp-note {
  min-height: 190px;
  padding: 24px;
  border-radius: 22px;
  background: #fff;
  border: 1px solid var(--ecms-line);
  box-shadow: var(--ecms-shadow);
  transform: rotate(-1deg);
}

.lp-note:nth-child(2) { transform: rotate(1.2deg) translateY(8px); }
.lp-note:nth-child(3) { transform: rotate(-.8deg); }
.lp-note:nth-child(4) { transform: rotate(1.6deg); }

.lp-note-icon {
  width: 44px;
  height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 13px;
  background: #e8f1ff;
  color: var(--ecms-coral);
  font-size: 20px;
  margin-bottom: 18px;
}

.lp-note-title.ant-typography {
  margin: 0 0 8px !important;
  font-size: 18px;
}

.lp-note-desc.ant-typography {
  margin: 0 !important;
  color: var(--ecms-ink-soft);
  font-size: 14px;
  line-height: 1.7;
}

/* FAQ */
.lp-split {
  display: grid;
  grid-template-columns: minmax(0, .85fr) minmax(0, 1.15fr);
  gap: 38px;
  align-items: start;
}

.lp-faq-lead {
  position: sticky;
  top: 100px;
}

.lp-faq.ant-collapse {
  background: transparent;
  border: 0;
}

.lp-faq .ant-collapse-item {
  margin-bottom: 12px;
  border: 1px solid var(--ecms-line) !important;
  border-radius: 16px !important;
  background: #fff;
  overflow: hidden;
}

.lp-faq .ant-collapse-header {
  padding: 18px 20px !important;
  align-items: center !important;
  color: var(--ecms-ink);
  font-size: 15px;
  font-weight: 800;
}

.lp-faq .ant-collapse-content {
  border-top: 1px solid var(--ecms-line);
  background: #f8fbff;
}

.lp-faq .ant-collapse-content-box {
  padding: 16px 20px !important;
  color: var(--ecms-ink-soft);
  font-size: 14.5px;
  line-height: 1.75;
}

/* Bottom CTA */
.lp-bottom-cta {
  margin: 72px 24px;
  padding: 44px 48px;
  border-radius: 32px;
  background: #2563eb;
  color: #fff;
  position: relative;
  overflow: hidden;
}

.lp-bottom-cta::after {
  content: '';
  position: absolute;
  right: -80px;
  bottom: -140px;
  width: 320px;
  height: 320px;
  border: 2px dashed rgba(219, 234, 254, .2);
  border-radius: 50%;
}

.lp-bottom-cta-inner {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 28px;
  max-width: 1200px;
  margin: 0 auto;
}

.lp-bottom-title.ant-typography {
  margin: 0 0 8px !important;
  color: #fff !important;
  font-family: var(--ecms-font-display);
  font-size: clamp(26px, 3vw, 38px);
  font-weight: 700;
  line-height: 1.18;
  letter-spacing: -0.02em;
}

.lp-bottom-desc.ant-typography {
  margin: 0 !important;
  max-width: 640px;
  color: #f2f7fd !important;
  font-size: 15.5px;
  font-weight: 500;
  line-height: 1.8;
}

.lp-bottom-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  flex-shrink: 0;
}

.lp-bottom-actions .ant-btn,
.lp-bottom-actions a.ant-btn {
  height: 48px;
  padding: 0 22px;
  border-radius: 12px;
  font-weight: 800;
  box-shadow: none;
}

.lp-bottom-actions a.ant-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  text-decoration: none;
}

/* About: stats */
.lp-stat-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0;
  border: 1px solid var(--ecms-line);
  border-radius: 22px;
  background: #fff;
  overflow: hidden;
  box-shadow: var(--ecms-shadow);
}

.lp-stat-cell {
  padding: 26px 22px;
  border-right: 1px solid var(--ecms-line);
  text-align: center;
}

.lp-stat-cell:last-child { border-right: 0; }

.lp-stat-value {
  display: block;
  font-family: var(--ecms-font-display);
  font-size: 34px;
  font-weight: 700;
  line-height: 1;
  color: var(--ecms-coral);
}

.lp-stat-label {
  display: block;
  margin-top: 8px;
  color: var(--ecms-ink-soft);
  font-size: 13px;
  font-weight: 700;
}

/* About: story cards */
.lp-story-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, .9fr);
  gap: 24px;
}

.lp-story-main {
  padding: 34px;
}

.lp-story-quote {
  margin: 0;
  padding-left: 22px;
  border-left: 4px solid var(--ecms-coral);
  font-family: var(--ecms-font-display);
  font-size: clamp(22px, 2.4vw, 30px);
  line-height: 1.35;
  letter-spacing: -0.02em;
}

.lp-story-body.ant-typography {
  margin: 22px 0 0 !important;
  color: var(--ecms-ink-soft);
  font-size: 15.5px;
  line-height: 1.8;
}

.lp-check-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 22px;
  margin-top: 28px;
  padding-top: 24px;
  border-top: 1px solid var(--ecms-line);
  list-style: none;
}

.lp-check-list li {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  font-size: 14px;
  font-weight: 700;
}

.lp-check-list .anticon {
  color: #1a9a7a;
  margin-top: 3px;
}

.lp-mission-stack {
  display: grid;
  gap: 20px;
}

.lp-mission-card {
  padding: 26px;
  flex: 1;
}

.lp-mission-card--sun {
  background: #fff8e7;
  border-color: #fde68a;
}

.lp-mission-icon {
  width: 44px;
  height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  background: #e8f1ff;
  color: var(--ecms-coral);
  font-size: 19px;
  margin-bottom: 16px;
}

.lp-mission-card--sun .lp-mission-icon {
  background: #fde68a;
  color: #b45309;
}

.lp-mission-title.ant-typography {
  margin: 0 0 8px !important;
  font-size: 19px;
}

.lp-mission-desc.ant-typography {
  margin: 0 !important;
  color: var(--ecms-ink-soft);
  font-size: 14px;
  line-height: 1.7;
}

/* About: process path */
.lp-process {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.lp-step {
  position: relative;
  padding: 26px 22px 24px;
  border-radius: 20px;
  background: #fff;
  border: 1px solid var(--ecms-line);
}

.lp-step::after {
  content: '';
  position: absolute;
  top: 38px;
  right: -18px;
  width: 20px;
  border-top: 2px dashed #93c5fd;
  transform: rotate(-18deg);
}

.lp-step:last-child::after { display: none; }

.lp-step-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: #14234b;
  color: #fff;
  font-family: var(--ecms-font-display);
  font-weight: 700;
  margin-bottom: 18px;
}

.lp-step:nth-child(even) .lp-step-number { background: var(--ecms-coral); }

.lp-step-title.ant-typography {
  margin: 0 0 8px !important;
  font-size: 18px;
}

.lp-step-desc.ant-typography {
  margin: 0 !important;
  color: var(--ecms-ink-soft);
  font-size: 14px;
  line-height: 1.7;
}

/* Contact: channel cards */
.lp-channels {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
}

.lp-channel {
  padding: 24px;
  border-radius: 22px;
  background: #fff;
  border: 1px solid var(--ecms-line);
  box-shadow: var(--ecms-shadow);
  transition: transform .25s ease;
}

.lp-channel:hover { transform: translateY(-5px); }

.lp-channel-icon {
  width: 46px;
  height: 46px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  background: #e8f1ff;
  color: var(--ecms-coral);
  font-size: 20px;
  margin-bottom: 16px;
}

.lp-channel--sun .lp-channel-icon { background: #fff4d6; color: #d97706; }
.lp-channel--sky .lp-channel-icon { background: #e0f2fe; color: #0284c7; }
.lp-channel--mint .lp-channel-icon { background: #dcfce7; color: #16a34a; }

.lp-channel-title {
  display: block;
  color: var(--ecms-ink-soft);
  font-size: 12.5px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: .06em;
}

.lp-channel-value {
  display: block;
  margin-top: 5px;
  font-size: 15px;
  font-weight: 800;
  line-height: 1.45;
}

.lp-channel-note {
  display: block;
  margin-top: 6px;
  color: var(--ecms-ink-soft);
  font-size: 13px;
  line-height: 1.6;
}

.lp-contact-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, .75fr);
  gap: 24px;
  align-items: start;
}

.lp-form-card .ant-card-body { padding: 28px; }

.lp-form-card .lead-form-intro { display: none; }

.lp-form-card .lead-placement-box.ant-checkbox-wrapper {
  align-items: center;
}

.lp-form-card .lead-placement-box .ant-checkbox {
  margin-top: 0;
}

.lp-form-header {
  margin-bottom: 24px;
  padding-bottom: 22px;
  border-bottom: 1px solid var(--ecms-line);
}

.lp-form-title.ant-typography {
  margin: 0 0 6px !important;
  font-size: 24px;
  letter-spacing: -0.02em;
}

.lp-form-desc.ant-typography {
  margin: 0 !important;
  color: var(--ecms-ink-soft);
  font-size: 14px;
}

.lp-side-stack {
  display: grid;
  gap: 20px;
}

.lp-side-card {
  padding: 26px;
}

.lp-promise-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  gap: 13px;
}

.lp-promise-list li {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  color: var(--ecms-ink-soft);
  font-size: 14px;
  line-height: 1.6;
}

.lp-promise-list .anticon {
  color: #1a9a7a;
  margin-top: 3px;
  flex-shrink: 0;
}

/* Contact mini map */
.lp-map {
  position: relative;
  height: 180px;
  margin-bottom: 22px;
  border-radius: 16px;
  overflow: hidden;
  background: linear-gradient(145deg, #dbeafe, #eff6ff);
  border: 1px solid var(--ecms-line);
}

.lp-map::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(29, 78, 216, .08) 1px, transparent 1px),
    linear-gradient(90deg, rgba(29, 78, 216, .08) 1px, transparent 1px);
  background-size: 26px 26px;
}

.lp-map-road {
  position: absolute;
  left: -10%;
  top: 58%;
  width: 120%;
  height: 12px;
  background: rgba(255, 255, 255, .85);
  transform: rotate(-9deg);
}

.lp-map-pin {
  position: absolute;
  top: 46%;
  left: 52%;
  width: 48px;
  height: 48px;
  border-radius: 50% 50% 50% 6px;
  background: var(--ecms-coral);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  transform: translate(-50%, -50%) rotate(-45deg);
  box-shadow: 0 14px 24px -10px rgba(29, 78, 216, .6);
}

.lp-map-pin .anticon { transform: rotate(45deg); }

.lp-map-label {
  position: absolute;
  left: 14px;
  bottom: 14px;
  padding: 9px 13px;
  border-radius: 12px;
  background: rgba(255, 255, 255, .94);
  font-size: 12px;
  font-weight: 800;
  color: var(--ecms-ink);
  box-shadow: 0 8px 22px rgba(14, 27, 54, .1);
}

.lp-map-label span {
  display: block;
  color: var(--ecms-ink-soft);
  font-weight: 600;
}

.lp-mini-faq .ant-collapse-header {
  padding: 13px 0 !important;
  font-size: 14px;
  font-weight: 700;
}

.lp-mini-faq .ant-collapse-content-box {
  padding: 0 0 12px !important;
  font-size: 13.5px;
  line-height: 1.7;
  color: var(--ecms-ink-soft);
}

/* Reveal */
.lp-reveal {
  opacity: 0;
  transform: translateY(18px);
  transition: opacity .7s ease, transform .7s ease;
}

.lp-reveal.is-revealed {
  opacity: 1;
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  .lp-reveal { opacity: 1; transform: none; transition: none; }
  .lp-ticker-track { animation: none; }
  .lp-hero-art::before,
  .lp-art-photo,
  .lp-art-photo img,
  .lp-art-note,
  .lp-art-chip,
  .lp-art-sticker { animation: none; }
}

/* Responsive */
@media (max-width: 1024px) {
  .lp-pricing-grid { grid-template-columns: 1fr; }
  .lp-notes, .lp-stat-strip, .lp-channels, .lp-process { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .lp-stat-cell:nth-child(2) { border-right: 0; }
  .lp-stat-cell:nth-child(-n+2) { border-bottom: 1px solid var(--ecms-line); }
  .lp-step::after { display: none; }
  .lp-split, .lp-story-grid, .lp-contact-grid { grid-template-columns: 1fr; }
  .lp-faq-lead { position: static; }
  .lp-bottom-cta-inner { flex-direction: column; align-items: flex-start; }
}

@media (max-width: 760px) {
  .lp-hero { margin: 0; padding: 36px 18px 42px; border-radius: 0; }
  .lp-hero-inner { grid-template-columns: 1fr; gap: 28px; }
  .lp-hero-art { min-height: 340px; }
  .lp-art-photo { inset: 18px 18px 120px 12px; }
  .lp-art-note { right: 0; top: 0; }
  .lp-art-sticker { right: 8px; bottom: 2px; width: 78px; height: 78px; }
  .lp-frame-ornament--northwest,
  .lp-frame-ornament--northeast { display: none; }
  .lp-frame-ornament--southwest { bottom: 3%; left: 5%; }
  .lp-frame-ornament--southeast { bottom: 3%; right: 5%; }
  .lp-ticker { margin: 16px 12px 0; border-radius: 16px; }
  .lp-shell { padding: 16px; }
  .lp-section { margin-top: 52px; }
  .lp-section-head { flex-direction: column; align-items: flex-start; }
  .lp-notes, .lp-stat-strip, .lp-channels, .lp-process { grid-template-columns: 1fr; }
  .lp-stat-cell { border-right: 0; border-bottom: 1px solid var(--ecms-line); }
  .lp-stat-cell:last-child { border-bottom: 0; }
  .lp-note { transform: none !important; }
  .lp-story-main { padding: 26px 22px; }
  .lp-check-list { grid-template-columns: 1fr; }
  .lp-bottom-cta { margin: 52px 12px; padding: 32px 22px; border-radius: 24px; }
  .lp-bottom-actions { width: 100%; }
  .lp-bottom-actions .ant-btn,
  .lp-bottom-actions a.ant-btn { flex: 1; }
}

/* ------------------------------------------------------------------ */
/* Small floating mascot used in the About / Pricing / Contact heroes  */
/* ------------------------------------------------------------------ */
.lp-mascot {
  position: absolute;
  z-index: 4;
  top: -16px;
  left: -14px;
  width: 116px;
  pointer-events: none;
  filter: drop-shadow(0 18px 24px rgba(2, 6, 23, 0.3));
  animation: mascot-float 6s ease-in-out infinite;
  will-change: transform;
}

.lp-mascot-svg {
  display: block;
  width: 100%;
  height: auto;
}

@keyframes mascot-float {
  0%,
  100% {
    transform: translateY(0) rotate(-5deg);
  }

  50% {
    transform: translateY(-12px) rotate(3deg);
  }
}

@media (max-width: 760px) {
  .lp-mascot {
    top: -22px;
    left: 2px;
    width: 86px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .lp-mascot {
    animation: none;
  }
}


/* ==================================================================== */
/* Course catalog — marketplace layout                                  */
/* Scoped to .cc-page so the editorial lp-* pages stay untouched.       */
/* ==================================================================== */

.cc-page {
  --cc-navy: #0b1830;
  --cc-blue: #1e40af;
  --cc-blue-deep: #1d4ed8;
  --cc-ground: #eef4fb;
  --cc-line: #dbe7f5;
  --cc-soft: #55627a;
  min-height: 100vh;
  padding-bottom: 0;
  background: var(--cc-ground);
  color: var(--ecms-ink);
  font-family: var(--ecms-font-body);
}

/* Keep AntD controls on the ECMS typeface. */
.cc-page .ant-typography,
.cc-page .ant-btn,
.cc-page .ant-input,
.cc-page .ant-input-affix-wrapper,
.cc-page .ant-btn > span {
  font-family: var(--ecms-font-body);
}

.cc-page ::selection {
  background: var(--ecms-sun);
  color: var(--ecms-ink);
}

.cc-page button:focus-visible,
.cc-page .ant-btn:focus-visible,
.cc-page .cc-sort-select:focus-visible,
.cc-page .ant-input:focus-visible {
  outline: 2px solid var(--cc-blue);
  outline-offset: 2px;
}

.cc-page .cc-search .ant-input:focus,
.cc-page .cc-search .ant-input:focus-visible,
.cc-page .cc-toolbar-search .ant-input:focus,
.cc-page .cc-toolbar-search .ant-input:focus-visible {
  outline: none !important;
  box-shadow: none !important;
}

.cc-hero button:focus-visible {
  outline-color: #fff;
}

.cc-page .ant-btn-primary:not(:disabled) {
  background: var(--cc-blue);
  border-color: var(--cc-blue);
  box-shadow: none;
  font-weight: 700;
}

.cc-page .ant-btn-primary:not(:disabled):hover {
  background: var(--cc-blue-deep) !important;
  border-color: var(--cc-blue-deep) !important;
}

/* ------------------------------------------------------------------ */
/* Hero                                                               */
/* ------------------------------------------------------------------ */

.cc-hero {
  position: relative;
  overflow: hidden;
  padding: 58px 24px 64px;
  border-radius: 0;
  background: #2563eb;
  color: #fff;
}

.cc-hero-inner {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(340px, 0.75fr);
  gap: 56px;
  align-items: center;
  max-width: 1280px;
  margin: 0 auto;
}

.cc-hero-copy {
  max-width: 720px;
}

.cc-hero-title.ant-typography {
  margin: 0 !important;
  max-width: 760px;
  color: #fff !important;
  font-family: var(--ecms-font-display);
  font-size: clamp(34px, 4.2vw, 56px);
  font-weight: 700;
  line-height: 1.12;
  letter-spacing: -0.025em;
}

.cc-hero-highlight {
  color: #fef08a;
  text-decoration: underline;
  text-decoration-color: #fb7185;
  text-decoration-thickness: 0.12em;
  text-underline-offset: 0.08em;
}

.cc-hero-lead.ant-typography {
  margin: 18px 0 0 !important;
  max-width: 60ch;
  color: #eff6ff !important;
  font-size: 16.5px;
  font-weight: 500;
  line-height: 1.75;
}

/* Search ------------------------------------------------------------- */

.cc-search {
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 640px;
  margin-top: 26px;
  padding: 8px 8px 8px 18px;
  border: 1px solid #fff;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 16px 32px -24px rgba(21, 40, 68, 0.5);
}

.cc-search:focus-within {
  border-color: #ffffff;
  box-shadow: 0 0 0 3px rgba(191, 219, 254, 0.5), 0 16px 32px -24px rgba(21, 40, 68, 0.5);
}

.cc-search .ant-input-prefix {
  margin-inline-end: 10px;
  color: #64748b;
  font-size: 18px;
}

.cc-search .cc-search-input.ant-input-affix-wrapper {
  flex: 1 1 auto;
  min-width: 0;
  padding: 0;
  border: 0 !important;
  background: transparent;
  box-shadow: none !important;
}

.cc-search .cc-search-input .ant-input {
  border: 0;
  background: transparent;
  color: var(--ecms-ink);
  font-size: 15.5px;
}

.cc-search .cc-search-input .ant-input::placeholder {
  color: #8794a8;
}

.cc-search .cc-search-input .ant-input-clear-icon {
  color: #94a3b8;
}

.cc-search-btn.ant-btn {
  flex: 0 0 auto;
  height: 46px;
  padding: 0 22px;
  border-radius: 11px !important;
  font-size: 13.5px;
  font-weight: 700;
}

.cc-search-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 15px;
  color: #dbeafe;
  font-size: 12.5px;
  font-weight: 600;
}

.cc-search-tags button {
  padding: 5px 12px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.18s ease, border-color 0.18s ease;
}

.cc-search-tags button:hover {
  border-color: #fef08a;
  background: rgba(255, 255, 255, 0.22);
  color: #fff;
}

/* Path panel --------------------------------------------------------- */

.cc-hero-route {
  position: relative;
  padding: 26px 26px 22px;
  border: 1px solid #fff7df;
  border-radius: 28px 28px 28px 8px;
  background: #fff7df;
  box-shadow: 0 22px 40px -30px rgba(21, 40, 68, 0.48);
}

.cc-route-kicker {
  display: block;
  color: #c62828;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.cc-route-list {
  position: relative;
  display: grid;
  gap: 18px;
  margin: 20px 0 0;
  padding: 0;
  list-style: none;
}

.cc-route-list::before {
  content: '';
  position: absolute;
  top: 14px;
  bottom: 14px;
  left: 17px;
  width: 1px;
  background: #b8aa87;
}

.cc-route-step {
  position: relative;
  display: flex;
  gap: 14px;
  align-items: flex-start;
}

.cc-route-num {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  border: 1px solid transparent;
  border-radius: 12px;
  background: #1e40af;
  color: #fff;
  font-size: 12px;
  font-weight: 800;
}

.cc-route-step:nth-child(2) .cc-route-num {
  background: #fb7185;
  color: #4c1020;
}

.cc-route-step:nth-child(3) .cc-route-num {
  background: #5eead4;
  color: #104e4a;
}

.cc-route-copy {
  min-width: 0;
}

.cc-route-copy strong {
  display: block;
  color: #152844;
  font-size: 14.5px;
  font-weight: 700;
  line-height: 1.35;
}

.cc-route-copy em {
  display: block;
  margin-top: 2px;
  color: #52627b;
  font-size: 12.5px;
  font-style: normal;
  line-height: 1.5;
}

.cc-route-foot {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px solid #e5dbc3;
  color: #52627b;
  font-size: 12.5px;
  line-height: 1.5;
}

.cc-route-count {
  color: #1e40af;
  font-size: 24px;
  font-weight: 800;
  letter-spacing: -0.02em;
}

/* ------------------------------------------------------------------ */
/* Shell + rail                                                       */
/* ------------------------------------------------------------------ */

.cc-shell {
  max-width: 1280px;
  margin: 0 auto;
  padding: 40px 24px 72px;
}

.cc-layout {
  display: grid;
  grid-template-columns: 252px minmax(0, 1fr);
  gap: 30px;
  align-items: start;
}

.cc-rail {
  position: sticky;
  top: 92px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-height: calc(100vh - 112px);
  padding-right: 4px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: #c3d4ea transparent;
}

.cc-rail-block {
  padding: 20px;
  border: 1px solid var(--cc-line);
  border-radius: 20px;
  background: #fff;
  box-shadow: 0 18px 40px -36px rgba(14, 27, 54, 0.7);
}

.cc-rail-title {
  margin: 0 0 12px;
  color: #7c8aa3;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.cc-rail-options {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.cc-rail-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  padding: 9px 12px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--ecms-ink-soft);
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 700;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease;
}

.cc-rail-option > span:first-child {
  min-width: 0;
  line-height: 1.35;
}

.cc-rail-option:hover {
  background: #f1f7ff;
  color: var(--ecms-ink);
}

.cc-rail-option.is-active {
  background: #e8f1ff;
  color: var(--cc-blue-deep);
}

.cc-rail-count {
  flex: 0 0 auto;
  min-width: 24px;
  padding: 1px 7px;
  border-radius: 999px;
  background: #eef4fb;
  color: #6b7c96;
  font-size: 11px;
  font-weight: 800;
  text-align: center;
}

.cc-rail-option.is-active .cc-rail-count {
  background: var(--cc-blue);
  color: #fff;
}

.cc-rail-options--cats {
  padding-right: 2px;
}

/* ------------------------------------------------------------------ */
/* Results toolbar                                                    */
/* ------------------------------------------------------------------ */

.cc-main {
  min-width: 0;
}

.cc-toolbar {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 14px;
  scroll-margin-top: 94px;
}

.cc-result-count {
  color: var(--ecms-ink-soft);
  font-size: 14px;
  font-weight: 600;
}

.cc-result-count strong {
  margin-right: 2px;
  color: var(--ecms-ink);
  font-size: 26px;
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
}

.cc-sort {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  color: var(--ecms-ink-soft);
  font-size: 12.5px;
  font-weight: 700;
}

.cc-toolbar-controls {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  min-width: 0;
}

.cc-toolbar-search.ant-input-affix-wrapper {
  width: clamp(210px, 25vw, 320px);
  height: 42px;
  padding: 0 13px;
  border-color: var(--cc-line);
  border-radius: 12px;
  background: #ffffff;
  box-shadow: none;
  color: var(--ecms-ink);
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.cc-toolbar-search.ant-input-affix-wrapper:hover {
  border-color: #9bbcf3;
}

.cc-toolbar-search.ant-input-affix-wrapper-focused {
  border-color: var(--cc-blue);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.cc-toolbar-search .ant-input-prefix {
  margin-right: 9px;
  color: #7186a4;
}

.cc-toolbar-search .ant-input {
  color: var(--ecms-ink);
}

.cc-sort-select {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  min-width: 210px;
  height: 42px;
  padding: 0 13px;
  border: 1px solid var(--cc-line);
  border-radius: 12px;
  background: #fff;
  color: var(--ecms-ink);
  font-size: 13px;
  font-weight: 700;
  text-align: left;
}

.cc-sort-select.ant-btn:hover {
  border-color: var(--cc-blue) !important;
  color: var(--ecms-ink) !important;
}

.cc-sort-menu-item {
  display: block;
  padding: 8px 12px;
  border-radius: 8px;
  color: #23262f;
  font-weight: 500;
}

.cc-sort-menu-item.is-active {
  background: #dbeafe;
  color: #172554;
  font-weight: 700;
}

.cc-active-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 18px;
}

.cc-active-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 6px 11px;
  border: 1px solid #cfe0f5;
  border-radius: 999px;
  background: #fff;
  color: #33476a;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.cc-active-pill:hover {
  border-color: #93b4e0;
  color: var(--cc-blue-deep);
}

.cc-active-pill .anticon {
  font-size: 10px;
}

.cc-active-clear {
  border: 0;
  background: transparent;
  color: var(--cc-blue-deep);
  font-family: inherit;
  font-size: 12px;
  font-weight: 800;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

/* ------------------------------------------------------------------ */
/* Course cards                                                       */
/* ------------------------------------------------------------------ */

.cc-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.cc-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 218px;
  overflow: hidden;
  border: 1px solid var(--cc-line);
  border-radius: 20px;
  background: #fff;
  box-shadow: 0 20px 44px -40px rgba(14, 27, 54, 0.75);
  transition: transform 0.24s ease, box-shadow 0.24s ease, border-color 0.24s ease;
}

.cc-card:hover {
  border-color: #c4d8f0;
  box-shadow: 0 28px 60px -42px rgba(14, 27, 54, 0.65);
  transform: translateY(-3px);
}

.cc-card-main {
  display: grid;
  min-width: 0;
  grid-template-columns: 236px minmax(0, 1fr);
  color: inherit;
  text-decoration: none;
}

.cc-card-main:focus-visible {
  outline: 3px solid var(--cc-blue);
  outline-offset: -3px;
}

.cc-card-media {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  min-height: 196px;
  overflow: hidden;
  background: #dfeafb;
}

.cc-card-media img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.5s ease;
}

.cc-card:hover .cc-card-media img {
  transform: scale(1.04);
}

.cc-card-fallback {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: radial-gradient(circle at 30% 20%, #e8f1ff, #cfe0f8);
  color: var(--cc-blue-deep);
}

.cc-card-fallback .anticon {
  font-size: 38px;
}

.cc-card-fallback > span {
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.22em;
}

.cc-badge {
  position: absolute;
  top: 12px;
  left: 12px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
}

.cc-badge--online {
  background: rgba(37, 99, 235, 0.92);
  color: #fff;
}

.cc-badge--offline {
  background: rgba(14, 27, 54, 0.84);
  color: #dbeafe;
}

.cc-badge--discount {
  right: 12px;
  left: auto;
  background: #fff;
  color: var(--cc-blue-deep);
  box-shadow: 0 8px 18px -10px rgba(14, 27, 54, 0.6);
}

.cc-card-body {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 20px 22px;
}

.cc-card-overline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}

.cc-card-cat {
  color: var(--cc-blue-deep);
  font-size: 11.5px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.cc-card-code {
  color: #8a98ad;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.cc-card-title {
  display: -webkit-box;
  overflow: hidden;
  margin: 0;
  color: var(--ecms-ink);
  font-size: 18.5px;
  font-weight: 700;
  line-height: 1.34;
  letter-spacing: -0.01em;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.cc-card-main:hover .cc-card-title {
  color: var(--cc-blue-deep);
}

.cc-card-desc {
  display: -webkit-box;
  margin: 8px 0 0;
  overflow: hidden;
  color: var(--ecms-ink-soft);
  font-size: 13.5px;
  line-height: 1.6;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.cc-card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 7px 14px;
  margin-top: auto;
  padding-top: 14px;
}

.cc-meta-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #5d6d86;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
}

.cc-meta-item .anticon {
  color: #7e9cc4;
  font-size: 13px;
}

/* Buy column -------------------------------------------------------- */

.cc-card-buy {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
  padding: 20px;
  border-left: 1px solid #edf3fb;
  background: linear-gradient(180deg, #fbfdff, #f5f9ff);
}

.cc-price {
  display: flex;
  flex-direction: column;
}

.cc-price-link {
  color: inherit;
  text-decoration: none;
}

.cc-price-link:focus-visible {
  outline: 2px solid var(--cc-blue);
  outline-offset: 3px;
}

.cc-price-label {
  color: #8a98ad;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.cc-price-now {
  margin-top: 3px;
  color: #c62828;
  font-size: 20px;
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: -0.02em;
}

.cc-price-now span {
  color: #c62828 !important;
}

.cc-price-old {
  margin-top: 2px;
  color: #98a5b8;
  font-size: 12.5px;
  font-weight: 600;
}

.cc-price-old span {
  font-weight: 600;
}

.cc-buy-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cc-page .cc-btn-buy.ant-btn {
  height: 42px;
  border-radius: 10px !important;
  font-size: 13px;
  font-weight: 800;
  box-shadow: 0 12px 22px -14px rgba(29, 78, 216, 0.9) !important;
}

.cc-btn-progress.ant-btn {
  height: 42px;
  border-radius: 10px !important;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.25;
  white-space: normal;
}

.cc-btn-progress.ant-btn:disabled {
  border-color: #dbe4ef !important;
  background: #eef2f7 !important;
  color: #7d8ca3 !important;
}

.cc-owned-pill {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 42px;
  border: 1px solid #b7ebd2;
  border-radius: 10px;
  background: #ecfdf5;
  color: #0f7a56;
  font-size: 13px;
  font-weight: 800;
}

.cc-btn-row {
  display: block;
}

.cc-btn-link.ant-btn {
  width: 100%;
  height: 38px;
  padding: 0 12px;
  border-radius: 8px;
  color: #4f6280;
  font-size: 12px;
  font-weight: 700;
}

.cc-btn-link.ant-btn:hover {
  background: #eaf2ff !important;
  color: var(--cc-blue-deep) !important;
}

.cc-btn-consult.ant-btn {
  border: 1px solid #17212f !important;
  background: #fff !important;
  color: #17212f !important;
}

.cc-btn-consult.ant-btn:hover {
  border-color: #17212f !important;
  background: #f2f4f7 !important;
  color: #101828 !important;
}

/* ------------------------------------------------------------------ */
/* Loading skeleton                                                   */
/* ------------------------------------------------------------------ */

.cc-card--skeleton {
  grid-template-columns: 236px minmax(0, 1fr) 218px;
  pointer-events: none;
}

.cc-skeleton-media {
  min-height: 196px;
  background: linear-gradient(90deg, #e9f1fb 25%, #f5f9ff 37%, #e9f1fb 63%);
  background-size: 400% 100%;
  animation: cc-shimmer 1.5s ease infinite;
}

.cc-skeleton-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 22px;
}

.cc-skeleton-body span {
  display: block;
  height: 12px;
  border-radius: 6px;
  background: linear-gradient(90deg, #e9f1fb 25%, #f5f9ff 37%, #e9f1fb 63%);
  background-size: 400% 100%;
  animation: cc-shimmer 1.5s ease infinite;
}

.cc-skeleton-body span:nth-child(1) {
  width: 42%;
  height: 10px;
}

.cc-skeleton-body span:nth-child(2) {
  width: 82%;
  height: 18px;
}

.cc-skeleton-body span:nth-child(3) {
  width: 64%;
}

.cc-skeleton-buy {
  border-left: 1px solid #edf3fb;
  background: linear-gradient(180deg, #fbfdff, #f5f9ff);
}

.cc-skeleton-buy::before {
  content: '';
  display: block;
  width: 60%;
  height: 14px;
  margin: 26px 20px 0;
  border-radius: 6px;
  background: linear-gradient(90deg, #e9f1fb 25%, #f5f9ff 37%, #e9f1fb 63%);
  background-size: 400% 100%;
  animation: cc-shimmer 1.5s ease infinite;
}

.cc-skeleton-buy::after {
  content: '';
  display: block;
  height: 42px;
  margin: 54px 20px 0;
  border-radius: 10px;
  background: linear-gradient(90deg, #e9f1fb 25%, #f5f9ff 37%, #e9f1fb 63%);
  background-size: 400% 100%;
  animation: cc-shimmer 1.5s ease infinite;
}

@keyframes cc-shimmer {
  0% {
    background-position: 100% 0;
  }
  100% {
    background-position: -100% 0;
  }
}

/* ------------------------------------------------------------------ */
/* Empty + load more                                                  */
/* ------------------------------------------------------------------ */

.cc-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 56px 24px;
  border: 1px dashed #c9dbf0;
  border-radius: 22px;
  background: #fff;
  text-align: center;
}

.cc-empty-icon {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border-radius: 20px;
  background: #e8f1ff;
  color: var(--cc-blue);
  font-size: 26px;
}

.cc-empty h3 {
  margin: 18px 0 8px;
  color: var(--ecms-ink);
  font-size: 20px;
  font-weight: 700;
}

.cc-empty p {
  max-width: 420px;
  margin: 0;
  color: var(--ecms-ink-soft);
  font-size: 14px;
  line-height: 1.65;
}

.cc-empty-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-top: 20px;
}

.cc-empty-actions .ant-btn {
  height: 40px;
  border-radius: 10px;
  font-weight: 700;
}

.cc-btn-ghost.ant-btn {
  border-color: #c9dbf0;
  background: #fff;
  color: #33476a;
}

.cc-btn-ghost.ant-btn:hover {
  border-color: var(--cc-blue-deep) !important;
  background: #f4f9ff !important;
  color: var(--cc-blue-deep) !important;
}

.cc-load-more {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-top: 24px;
}

.cc-load-more .ant-btn {
  height: 44px;
  padding: 0 22px;
  border: 1px solid #c9dbf0;
  border-radius: 11px;
  background: #fff;
  color: var(--cc-blue-deep);
  font-weight: 800;
}

.cc-load-more .ant-btn:hover {
  border-color: var(--cc-blue-deep) !important;
  background: #f4f9ff !important;
  color: var(--cc-blue-deep) !important;
}

.cc-load-more span {
  color: #8a98ad;
  font-size: 11.5px;
  font-weight: 600;
}

/* ------------------------------------------------------------------ */
/* Bottom CTA                                                         */
/* ------------------------------------------------------------------ */

.cc-cta {
  position: relative;
  margin-top: 56px;
  padding: 38px 40px;
  overflow: hidden;
  border-radius: 26px;
  background:
    radial-gradient(500px 220px at 88% 20%, rgba(147, 197, 253, 0.32), transparent 70%),
    linear-gradient(120deg, #2563eb, #1d4ed8);
  color: #fff;
}

.cc-cta-glow {
  position: absolute;
  top: -110px;
  right: 8%;
  width: 320px;
  height: 320px;
  border: 1px solid rgba(147, 197, 253, 0.16);
  border-radius: 50%;
  pointer-events: none;
}

.cc-cta-glow::after {
  content: '';
  position: absolute;
  inset: 56px;
  border: 1px dashed rgba(147, 197, 253, 0.18);
  border-radius: 50%;
}

.cc-cta-inner {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 32px;
}

.cc-cta-copy {
  min-width: 0;
}

.cc-cta-kicker {
  display: block;
  margin-bottom: 10px;
  color: #93c5fd;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.cc-cta-title {
  margin: 0;
  color: #fff;
  font-size: clamp(24px, 2.8vw, 34px);
  font-weight: 700;
  line-height: 1.18;
  letter-spacing: -0.02em;
}

.cc-cta-desc {
  max-width: 620px;
  margin: 8px 0 0;
  color: #c1d0e4;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.7;
}

.cc-cta-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 10px;
}

.cc-cta-actions .ant-btn {
  height: 46px;
  padding: 0 20px;
  border-radius: 11px;
  font-weight: 700;
}

.cc-page .cc-cta-primary.ant-btn-primary:not(:disabled) {
  border-color: #ffffff !important;
  background: #ffffff !important;
  color: #172b4d !important;
  box-shadow: 0 12px 24px -18px rgba(15, 23, 42, 0.55);
}

.cc-page .cc-cta-primary.ant-btn-primary:not(:disabled):hover {
  border-color: #eff6ff !important;
  background: #eff6ff !important;
  color: #172b4d !important;
}

.cc-cta-ghost.ant-btn {
  border-color: rgba(191, 219, 254, 0.4);
  background: transparent;
  color: #fff;
}

.cc-cta-ghost.ant-btn:hover {
  border-color: #bfdbfe !important;
  background: rgba(255, 255, 255, 0.08) !important;
  color: #fff !important;
}

/* ------------------------------------------------------------------ */
/* Responsive                                                         */
/* ------------------------------------------------------------------ */

@media (max-width: 1180px) {
  .cc-card {
    grid-template-columns: minmax(0, 1fr) 200px;
  }

  .cc-card-main {
    grid-template-columns: 200px minmax(0, 1fr);
  }

  .cc-card--skeleton {
    grid-template-columns: 200px minmax(0, 1fr) 200px;
  }

  .cc-card-body {
    padding: 18px;
  }

  .cc-card-buy {
    padding: 18px;
  }

  .cc-card-title {
    font-size: 17.5px;
  }
}

@media (max-width: 1080px) {
  .cc-layout {
    grid-template-columns: 1fr;
    gap: 20px;
  }

  .cc-rail {
    position: static;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
    gap: 14px;
    max-height: none;
    padding-right: 0;
    overflow: visible;
  }

  .cc-rail-block {
    padding: 16px;
  }

  .cc-rail-options {
    flex-direction: row;
    flex-wrap: wrap;
  }

  .cc-rail-option {
    width: auto;
  }

  .cc-rail-options--cats {
    padding-right: 4px;
  }
}

@media (max-width: 980px) {
  .cc-hero-inner {
    grid-template-columns: 1fr;
    gap: 38px;
  }

  .cc-hero-route {
    max-width: 540px;
  }
}

@media (max-width: 820px) {
  .cc-card {
    grid-template-columns: 1fr;
  }

  .cc-card-main {
    grid-template-columns: 168px minmax(0, 1fr);
  }

  .cc-card-buy {
    grid-column: 1 / -1;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    padding: 14px 18px;
    border-top: 1px solid #edf3fb;
    border-left: 0;
  }

  .cc-price {
    flex: 1 1 auto;
  }

  .cc-buy-actions {
    flex: 0 0 220px;
  }

  .cc-card-media {
    min-height: 172px;
  }

  .cc-skeleton-buy {
    grid-column: 1 / -1;
    min-height: 84px;
    border-top: 1px solid #edf3fb;
    border-left: 0;
  }

  .cc-skeleton-buy::before {
    margin-top: 18px;
  }

  .cc-skeleton-buy::after {
    margin-top: 14px;
  }
}

@media (max-width: 760px) {
  .cc-hero {
    padding: 42px 18px 46px;
    border-radius: 0;
  }

  .cc-hero-title.ant-typography {
    font-size: clamp(30px, 8vw, 42px);
  }

  .cc-hero-lead.ant-typography {
    font-size: 15.5px;
  }

  .cc-search {
    flex-wrap: wrap;
    padding: 10px;
  }

  .cc-search .cc-search-input.ant-input-affix-wrapper {
    flex: 1 1 calc(100% - 8px);
    padding: 5px 6px;
  }

  .cc-search-btn.ant-btn {
    width: 100%;
    margin-top: 2px;
  }

  .cc-shell {
    padding: 28px 16px 56px;
  }

  .cc-rail {
    grid-template-columns: 1fr;
  }

  .cc-toolbar {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
  }

  .cc-toolbar-controls {
    align-items: stretch;
    flex-direction: column;
    width: 100%;
  }

  .cc-toolbar-search.ant-input-affix-wrapper {
    width: 100%;
  }

  .cc-sort {
    justify-content: space-between;
    width: 100%;
  }

  .cc-sort-select {
    flex: 1;
    min-width: 0;
  }

  .cc-card {
    grid-template-columns: 1fr;
  }

  .cc-card-main {
    grid-template-columns: 1fr;
  }

  .cc-card-media {
    min-height: 208px;
    max-height: 240px;
  }

  .cc-card-buy {
    flex-direction: column;
    align-items: stretch;
  }

  .cc-buy-actions {
    flex: 1 1 auto;
  }

  .cc-skeleton-media {
    min-height: 208px;
  }

  .cc-skeleton-buy {
    min-height: 150px;
  }

  .cc-cta {
    margin-top: 40px;
    padding: 30px 24px;
    border-radius: 22px;
  }

  .cc-cta-inner {
    flex-direction: column;
    align-items: flex-start;
    gap: 24px;
  }

  .cc-cta-actions {
    flex-wrap: wrap;
    width: 100%;
  }

  .cc-cta-actions .ant-btn {
    flex: 1 1 160px;
  }
}

@media (max-width: 480px) {
  .cc-hero-route {
    padding: 22px 20px 20px;
  }

  .cc-route-foot {
    align-items: flex-start;
  }

  .cc-result-count strong {
    font-size: 23px;
  }

  .cc-card-body {
    padding: 16px 16px 18px;
  }

  .cc-card-title {
    font-size: 16.5px;
  }

  .cc-card-meta {
    gap: 6px 10px;
  }

  .cc-empty {
    padding: 44px 18px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cc-card,
  .cc-card-media img,
  .cc-rail-option,
  .cc-search-tags button {
    transition: none;
  }

  .cc-card:hover {
    transform: none;
  }

  .cc-card:hover .cc-card-media img {
    transform: none;
  }

  .cc-skeleton-media,
  .cc-skeleton-body span,
  .cc-skeleton-buy::before,
  .cc-skeleton-buy::after {
    animation: none;
  }
}

/* ------------------------------------------------------------------ */
/* Hero mascot (replaces the old route panel)                         */
/* ------------------------------------------------------------------ */

.cc-hero-mascot {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 380px;
  isolation: isolate;
}

.cc-hero-mascot-glow {
  position: absolute;
  inset: 6% 2% 10%;
  z-index: -2;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(254, 240, 138, 0.5) 0%, rgba(37, 99, 235, 0) 62%);
  filter: blur(6px);
}

.cc-hero-mascot-orbit {
  position: absolute;
  inset: 4% 6%;
  z-index: -1;
  border: 2px dashed rgba(219, 234, 254, 0.5);
  border-radius: 50%;
  transform: rotate(-8deg);
  animation: cc-mascot-orbit 40s linear infinite;
}

.cc-hero-mascot-svg {
  width: min(100%, 340px);
  height: auto;
  filter: drop-shadow(0 26px 34px rgba(8, 20, 40, 0.4));
  animation: cc-mascot-float 5.5s ease-in-out infinite;
  will-change: transform;
}

.cc-hero-mascot-caption {
  padding: 7px 16px;
  border: 1px solid rgba(255, 255, 255, 0.4);
  border-radius: 999px;
  background: rgba(9, 22, 44, 0.4);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.02em;
  white-space: nowrap;
  backdrop-filter: blur(8px);
}

@keyframes cc-mascot-float {
  0%,
  100% {
    transform: translateY(0) rotate(-2deg);
  }

  50% {
    transform: translateY(-14px) rotate(2deg);
  }
}

@keyframes cc-mascot-orbit {
  from {
    transform: rotate(-8deg);
  }

  to {
    transform: rotate(352deg);
  }
}

@media (max-width: 980px) {
  .cc-hero-mascot {
    max-width: 480px;
    min-height: 340px;
    margin: 0 auto;
  }
}

@media (max-width: 760px) {
  .cc-hero-mascot {
    min-height: 300px;
  }

  .cc-hero-mascot-svg {
    width: min(100%, 280px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .cc-hero-mascot-svg,
  .cc-hero-mascot-orbit {
    animation: none;
  }
}


/* ==================================================================== */
/* Course detail — editorial "course dossier"                           */
/* Scoped to .cd-* so catalog (cc-*) and landing (lp-*) stay untouched. */
/* ==================================================================== */

.cd-page {
  --cd-navy: #0b1830;
  --cd-navy-2: #14264a;
  --cd-blue: #2563eb;
  --cd-blue-deep: #1d4ed8;
  --cd-blue-soft: #dbeafe;
  --cd-ground: #eef4fb;
  --cd-surface: #ffffff;
  --cd-line: #dbe7f5;
  --cd-line-strong: #c5d8ef;
  --cd-soft: #55627a;
  --cd-mint: #0f9d78;
  --cd-amber: #b45309;
  --cd-red: #c02c38;
  --cd-radius: 24px;
  min-height: 100vh;
  padding-bottom: 88px;
  background:
    radial-gradient(900px 480px at 92% -8%, rgba(37, 99, 235, 0.08), transparent 62%),
    radial-gradient(680px 420px at 0% 18%, rgba(147, 197, 253, 0.14), transparent 58%),
    var(--cd-ground);
  color: var(--ecms-ink, #182741);
  font-family: var(--ecms-font-body, 'Nunito', system-ui, sans-serif);
}

.cd-page *,
.cd-page *::before,
.cd-page *::after {
  box-sizing: border-box;
}

.cd-page ::selection {
  background: var(--ecms-sun, #a9d1ff);
  color: var(--cd-navy);
}

.cd-page button:focus-visible,
.cd-page a:focus-visible,
.cd-page .ant-btn:focus-visible {
  outline: 2px solid var(--cd-blue);
  outline-offset: 3px;
  border-radius: 8px;
}

/* ------------------------------------------------------------------ */
/* Breadcrumb bar                                                      */
/* ------------------------------------------------------------------ */

.cd-crumb-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  width: min(1320px, calc(100% - 48px));
  margin: 0 auto;
  padding: 22px 2px 4px;
}

.cd-crumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 9px;
  min-width: 0;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--cd-soft);
}

.cd-crumb a {
  color: var(--cd-soft);
  text-decoration: none;
  transition: color 0.18s ease;
}

.cd-crumb a:hover {
  color: var(--cd-blue);
}

.cd-crumb span[aria-hidden='true'] {
  color: #a9bdd6;
  font-weight: 600;
}

.cd-crumb span[aria-current='page'] {
  max-width: 46ch;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--cd-navy);
}

.cd-back {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex: 0 0 auto;
  padding: 8px 14px;
  border: 1px solid var(--cd-line);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.7);
  color: var(--cd-navy);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  transition: border-color 0.18s ease, background 0.18s ease, transform 0.18s ease;
}

.cd-back:hover {
  border-color: var(--cd-line-strong);
  background: #fff;
  transform: translateX(-2px);
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

.cd-hero {
  position: relative;
  overflow: hidden;
  width: min(1320px, calc(100% - 48px));
  margin: 20px auto 0;
  padding: 46px 48px 48px;
  border: 1px solid rgba(197, 216, 239, 0.85);
  border-radius: 34px;
  background:
    radial-gradient(680px 340px at 86% 8%, rgba(37, 99, 235, 0.13), transparent 62%),
    radial-gradient(520px 320px at 4% 96%, rgba(147, 197, 253, 0.24), transparent 64%),
    linear-gradient(150deg, #ffffff 0%, #f7fbff 52%, #edf5ff 100%);
  box-shadow: 0 34px 70px -52px rgba(14, 27, 54, 0.55);
}

.cd-hero::after {
  content: '';
  position: absolute;
  right: -150px;
  top: -160px;
  width: 420px;
  height: 420px;
  border-radius: 50%;
  border: 1px solid rgba(37, 99, 235, 0.12);
  pointer-events: none;
}

.cd-hero-grid {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(rgba(37, 99, 235, 0.045) 1px, transparent 1px),
    linear-gradient(90deg, rgba(37, 99, 235, 0.045) 1px, transparent 1px);
  background-size: 58px 58px;
  -webkit-mask-image: radial-gradient(circle at 68% 26%, #000 0%, transparent 74%);
  mask-image: radial-gradient(circle at 68% 26%, #000 0%, transparent 74%);
}

.cd-hero-orbit {
  position: absolute;
  left: -170px;
  bottom: -230px;
  width: 520px;
  height: 520px;
  border-radius: 50%;
  border: 1px dashed rgba(37, 99, 235, 0.16);
  pointer-events: none;
}

.cd-hero-inner {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(320px, 0.8fr);
  gap: 52px;
  align-items: center;
}

.cd-hero-copy {
  min-width: 0;
}

.cd-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 20px;
}

.cd-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border: 1px solid transparent;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.04em;
  line-height: 1.5;
  white-space: nowrap;
}

.cd-chip .anticon {
  font-size: 11px;
}

.cd-chip--type {
  border-color: rgba(37, 99, 235, 0.24);
  background: rgba(37, 99, 235, 0.08);
  color: var(--cd-blue-deep);
  text-transform: uppercase;
}

.cd-chip--type.is-online {
  border-color: rgba(37, 99, 235, 0.24);
  background: rgba(37, 99, 235, 0.08);
  color: var(--cd-blue-deep);
}

.cd-chip--type.is-offline {
  border-color: rgba(15, 157, 120, 0.26);
  background: rgba(15, 157, 120, 0.09);
  color: #0b7a5d;
}

.cd-chip--category {
  border-color: var(--cd-line);
  background: rgba(255, 255, 255, 0.84);
  color: #33425c;
}

.cd-chip--free {
  border-color: rgba(15, 157, 120, 0.28);
  background: rgba(15, 157, 120, 0.1);
  color: #0b7a5d;
}

.cd-chip--code {
  border-color: transparent;
  background: rgba(11, 24, 48, 0.06);
  color: var(--cd-soft);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 10.5px;
  letter-spacing: 0.06em;
}

.cd-chip--status {
  border-color: var(--cd-line);
  background: #fff;
  color: var(--cd-soft);
  text-transform: uppercase;
}

.cd-chip--status.cd-status-published,
.cd-chip--status.cd-status-open,
.cd-chip--status.cd-status-active,
.cd-chip--status.cd-status-ongoing,
.cd-chip--status.cd-status-scheduled,
.cd-chip--status.cd-status-upcoming {
  border-color: rgba(15, 157, 120, 0.26);
  background: rgba(15, 157, 120, 0.09);
  color: #0b7a5d;
}

.cd-chip--status.cd-status-draft,
.cd-chip--status.cd-status-pending {
  border-color: rgba(180, 83, 9, 0.24);
  background: rgba(245, 158, 11, 0.11);
  color: var(--cd-amber);
}

.cd-chip--status.cd-status-finished,
.cd-chip--status.cd-status-completed,
.cd-chip--status.cd-status-closed,
.cd-chip--status.cd-status-cancelled {
  border-color: rgba(85, 98, 122, 0.2);
  background: rgba(85, 98, 122, 0.08);
  color: var(--cd-soft);
}

.cd-chip--status.cd-status-cancelled {
  border-color: rgba(192, 44, 56, 0.22);
  background: rgba(192, 44, 56, 0.08);
  color: var(--cd-red);
}

.cd-chip--required {
  border-color: rgba(37, 99, 235, 0.16);
  background: rgba(37, 99, 235, 0.07);
  color: var(--cd-blue-deep);
}

.cd-title {
  margin: 0 0 16px;
  font-family: var(--ecms-font-display, 'Nunito', system-ui, sans-serif);
  font-size: clamp(2rem, 3.3vw, 3.2rem);
  font-weight: 800;
  letter-spacing: -0.032em;
  line-height: 1.05;
  color: var(--cd-navy);
  text-wrap: balance;
}

.cd-lead {
  max-width: 66ch;
  margin: 0 0 28px;
  color: var(--cd-soft);
  font-size: 15.5px;
  line-height: 1.72;
}

.cd-facts {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  padding-top: 24px;
  border-top: 1px solid rgba(197, 216, 239, 0.8);
}

.cd-fact {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.cd-fact-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 38px;
  height: 38px;
  border: 1px solid rgba(37, 99, 235, 0.14);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.9);
  color: var(--cd-blue);
  font-size: 16px;
}

.cd-fact-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.cd-fact-copy em {
  font-style: normal;
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  color: #7c8ca4;
}

.cd-fact-copy strong {
  overflow: hidden;
  color: var(--cd-navy);
  font-size: 13px;
  font-weight: 800;
  line-height: 1.35;
  text-overflow: ellipsis;
}

.cd-hero-media {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.cd-cover {
  position: relative;
  overflow: hidden;
  aspect-ratio: 4 / 3;
  border: 8px solid var(--cd-navy);
  border-radius: 24px;
  background:
    radial-gradient(420px 260px at 78% 12%, rgba(37, 99, 235, 0.4), transparent 60%),
    linear-gradient(145deg, #0b1830, #163869);
  box-shadow: 0 30px 50px -32px rgba(14, 27, 54, 0.75);
}

.cd-cover::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, transparent 55%, rgba(8, 20, 40, 0.55));
  pointer-events: none;
}

.cd-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.cd-cover-fallback {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: rgba(255, 255, 255, 0.92);
}

.cd-cover-fallback .anticon {
  font-size: 42px;
  opacity: 0.85;
}

.cd-cover-fallback strong {
  font-size: 26px;
  font-weight: 800;
  letter-spacing: 0.28em;
  text-indent: 0.28em;
}

.cd-cover-tag {
  position: absolute;
  z-index: 1;
  left: 14px;
  bottom: 14px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 999px;
  background: rgba(9, 22, 44, 0.55);
  color: #e8f2ff;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  backdrop-filter: blur(8px);
}

.cd-cover-note {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--cd-soft);
  font-size: 11.5px;
  font-weight: 700;
  text-align: center;
}

.cd-cover-note .anticon {
  color: var(--cd-blue);
  font-size: 14px;
}

/* ------------------------------------------------------------------ */
/* Shell + layout                                                      */
/* ------------------------------------------------------------------ */

.cd-shell {
  width: min(1320px, calc(100% - 48px));
  margin: 0 auto;
}

.cd-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 368px;
  gap: 28px;
  align-items: start;
  padding-top: 28px;
}

.cd-main {
  min-width: 0;
}

/* ------------------------------------------------------------------ */
/* Tabs                                                                */
/* ------------------------------------------------------------------ */

.cd-tabs {
  display: flex;
  gap: 4px;
  overflow-x: auto;
  padding: 8px;
  border: 1px solid var(--cd-line);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.88);
  box-shadow: 0 18px 34px -30px rgba(14, 27, 54, 0.5);
  backdrop-filter: blur(16px) saturate(140%);
  -webkit-backdrop-filter: blur(16px) saturate(140%);
  scrollbar-width: thin;
}

.cd-tabs::-webkit-scrollbar {
  height: 4px;
}

.cd-tabs::-webkit-scrollbar-thumb {
  border-radius: 999px;
  background: #c9dbef;
}

.cd-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex: 0 0 auto;
  padding: 10px 17px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--cd-soft);
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.18s ease, color 0.18s ease;
}

.cd-tab:hover {
  background: rgba(37, 99, 235, 0.06);
  color: var(--cd-blue-deep);
}

.cd-tab.is-active {
  background: var(--cd-blue);
  color: #fff;
  box-shadow: 0 12px 22px -14px rgba(37, 99, 235, 0.8);
}

.cd-tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: rgba(11, 24, 48, 0.08);
  color: inherit;
  font-size: 10.5px;
  font-weight: 800;
  line-height: 1;
}

.cd-tab.is-active .cd-tab-count {
  background: rgba(255, 255, 255, 0.18);
}

/* ------------------------------------------------------------------ */
/* Panel + content blocks                                              */
/* ------------------------------------------------------------------ */

.cd-panel {
  margin-top: 18px;
  padding: 36px;
  border: 1px solid var(--cd-line);
  border-radius: var(--cd-radius);
  background: var(--cd-surface);
  box-shadow: 0 26px 56px -46px rgba(14, 27, 54, 0.5);
}

.cd-stack {
  display: flex;
  flex-direction: column;
  gap: 38px;
}

.cd-block + .cd-block {
  padding-top: 34px;
  border-top: 1px dashed var(--cd-line);
}

.cd-block-head {
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
  margin-bottom: 22px;
}

.cd-block-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border: 1px solid rgba(37, 99, 235, 0.18);
  border-radius: 16px;
  background: rgba(37, 99, 235, 0.06);
  color: var(--cd-blue-deep);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 14px;
  font-weight: 800;
  letter-spacing: 0.04em;
}

.cd-block-head h2 {
  margin: 3px 0 6px;
  color: var(--cd-navy);
  font-family: var(--ecms-font-display, 'Nunito', system-ui, sans-serif);
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.2;
}

.cd-block-head p {
  margin: 0;
  max-width: 66ch;
  color: var(--cd-soft);
  font-size: 13.5px;
  line-height: 1.6;
}

.cd-prose {
  max-width: 74ch;
  margin: 0;
  color: #3d4c66;
  font-size: 15px;
  line-height: 1.85;
  white-space: pre-line;
}

/* Outcomes ---------------------------------------------------------- */

.cd-outcomes {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
  counter-reset: cd-outcome;
}

.cd-outcomes li {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) 22px;
  gap: 14px;
  align-items: center;
  padding: 15px 18px;
  border: 1px solid var(--cd-line);
  border-radius: 14px;
  background: linear-gradient(120deg, #fbfdff, #f5faff);
  transition: border-color 0.18s ease, transform 0.18s ease, box-shadow 0.18s ease;
}

.cd-outcomes li:hover {
  border-color: rgba(37, 99, 235, 0.3);
  transform: translateY(-1px);
  box-shadow: 0 16px 30px -26px rgba(37, 99, 235, 0.6);
}

.cd-outcome-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--cd-navy);
  color: #cfe4ff;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 800;
}

.cd-outcome-text {
  color: #26344c;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.55;
}

.cd-outcome-check {
  color: var(--cd-mint);
  font-size: 16px;
}

/* Specs ------------------------------------------------------------- */

.cd-specs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 32px;
  margin: 0;
}

.cd-spec {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 0;
  border-top: 1px solid #eaf2fb;
}

.cd-spec:nth-child(-n + 2) {
  border-top: 0;
}

.cd-spec dt {
  margin: 0;
  color: #8394ad;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.cd-spec dd {
  margin: 0;
  color: var(--cd-navy);
  font-size: 14px;
  font-weight: 700;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

/* Curriculum -------------------------------------------------------- */

.cd-curriculum {
  overflow: hidden;
  border: 1px solid var(--cd-line);
  border-radius: 18px;
  background: #fbfdff;
}

.cd-curriculum-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 18px;
  padding: 13px 18px;
  border-bottom: 1px solid var(--cd-line);
  background: linear-gradient(120deg, #eef6ff, #f8fbff);
  color: var(--cd-soft);
  font-size: 12px;
  font-weight: 800;
}

.cd-curriculum-bar span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.cd-curriculum-bar .anticon {
  color: var(--cd-blue);
}

.cd-chapters,
.cd-lessons {
  margin: 0;
  padding: 0;
  list-style: none;
}

.cd-chapter {
  border-top: 1px solid #e8f1fb;
}

.cd-chapter:first-child {
  border-top: 0;
}

.cd-chapter-head {
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr) 22px;
  gap: 13px;
  align-items: center;
  width: 100%;
  padding: 15px 18px;
  border: 0;
  background: transparent;
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.18s ease;
}

.cd-chapter-head:hover,
.cd-chapter-head.is-open {
  background: rgba(37, 99, 235, 0.04);
}

.cd-chapter-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border: 1px solid rgba(37, 99, 235, 0.16);
  border-radius: 11px;
  background: #fff;
  color: var(--cd-blue);
  font-size: 15px;
}

.cd-chapter-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.cd-chapter-copy strong {
  color: var(--cd-navy);
  font-size: 14.5px;
  font-weight: 800;
  line-height: 1.4;
}

.cd-chapter-copy em {
  color: #8394ad;
  font-style: normal;
  font-size: 11.5px;
  font-weight: 700;
}

.cd-chapter-toggle {
  position: relative;
  width: 9px;
  height: 9px;
  margin-right: 4px;
  border-right: 2px solid #7c8ca4;
  border-bottom: 2px solid #7c8ca4;
  transform: rotate(45deg);
  transition: transform 0.22s ease, border-color 0.22s ease;
}

.cd-chapter-toggle.is-open {
  border-color: var(--cd-blue);
  transform: rotate(-135deg);
}

.cd-lessons {
  padding: 2px 0 10px;
}

.cd-lessons .cd-chapter {
  margin-left: 26px;
  border-top: 1px solid #eef4fc;
}

.cd-lessons .cd-chapter-head {
  padding: 11px 18px;
}

.cd-lesson {
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  margin: 0 18px 0 34px;
  padding: 10px 12px;
  border-radius: 10px;
  transition: background 0.18s ease;
}

.cd-lesson:hover {
  background: rgba(37, 99, 235, 0.05);
}

.cd-lesson-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: 1px solid #e4eefb;
  border-radius: 9px;
  background: #fff;
  color: #6b7f99;
  font-size: 13px;
}

.cd-lesson-title {
  min-width: 0;
  color: #33425c;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
}

.cd-lesson-meta {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 6px;
}

.cd-lesson-time {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #8394ad;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.cd-lesson .cd-chip {
  padding: 3px 8px;
  font-size: 9.5px;
  letter-spacing: 0.05em;
}

/* Timeline ---------------------------------------------------------- */

.cd-timeline {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.cd-session {
  display: grid;
  grid-template-columns: 86px minmax(0, 1fr) 46px;
  gap: 16px;
  align-items: center;
  padding: 15px 0;
  border-top: 1px solid #eaf2fb;
}

.cd-session:first-child {
  border-top: 0;
}

.cd-session-date {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  padding: 9px 6px;
  border: 1px solid rgba(37, 99, 235, 0.16);
  border-radius: 13px;
  background: linear-gradient(160deg, #eef6ff, #f9fcff);
}

.cd-session-date strong {
  color: var(--cd-navy);
  font-size: 21px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.02em;
}

.cd-session-date span {
  color: var(--cd-blue-deep);
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-align: center;
  text-transform: uppercase;
  white-space: nowrap;
}

.cd-session-date em {
  color: #8394ad;
  font-style: normal;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.cd-session-body {
  min-width: 0;
}

.cd-session-top {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 5px;
}

.cd-session-top h3 {
  margin: 0;
  color: var(--cd-navy);
  font-size: 14px;
  font-weight: 800;
  line-height: 1.4;
}

.cd-session-top .cd-chip {
  padding: 2px 8px;
  font-size: 9px;
}

.cd-session-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
  color: var(--cd-soft);
  font-size: 12px;
  font-weight: 600;
}

.cd-session-meta span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.cd-session-meta .anticon {
  color: #8394ad;
  font-size: 12px;
}

.cd-session-number {
  justify-self: end;
  color: #b6c7dc;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 800;
}

/* Process ----------------------------------------------------------- */

.cd-process {
  margin: 0;
  padding: 0;
  list-style: none;
}

.cd-process-step {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  gap: 18px;
  padding: 20px 0;
  border-top: 1px solid #eaf2fb;
}

.cd-process-step:first-child {
  border-top: 0;
  padding-top: 0;
}

.cd-process-num {
  color: transparent;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 34px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.03em;
  -webkit-text-stroke: 1.4px #b9d0eb;
}

.cd-process-step h3 {
  margin: 0 0 6px;
  color: var(--cd-navy);
  font-size: 15.5px;
  font-weight: 800;
  line-height: 1.4;
}

.cd-process-step p {
  max-width: 70ch;
  margin: 0;
  color: var(--cd-soft);
  font-size: 13.5px;
  line-height: 1.7;
}

/* Empty note -------------------------------------------------------- */

.cd-empty-note {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 38px 24px;
  border: 1px dashed var(--cd-line-strong);
  border-radius: 16px;
  background: #fbfdff;
  color: var(--cd-soft);
  text-align: center;
}

.cd-empty-note .anticon {
  color: #9db4d0;
  font-size: 26px;
}

.cd-empty-note p {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
}

/* ------------------------------------------------------------------ */
/* Consult band                                                        */
/* ------------------------------------------------------------------ */

.cd-consult {
  position: relative;
  overflow: hidden;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.02fr);
  gap: 32px;
  align-items: start;
  margin-top: 28px;
  padding: 34px;
  border-radius: 26px;
  background:
    radial-gradient(620px 300px at 90% 0%, rgba(96, 165, 250, 0.55), transparent 62%),
    linear-gradient(135deg, #1d4ed8 0%, #2563eb 58%, #3b82f6 100%);
  color: #fff;
  box-shadow: 0 36px 70px -46px rgba(29, 78, 216, 0.9);
}

.cd-consult::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(rgba(147, 197, 253, 0.07) 1px, transparent 1px),
    linear-gradient(90deg, rgba(147, 197, 253, 0.07) 1px, transparent 1px);
  background-size: 46px 46px;
  -webkit-mask-image: radial-gradient(circle at 20% 40%, #000, transparent 72%);
  mask-image: radial-gradient(circle at 20% 40%, #000, transparent 72%);
}

.cd-consult-copy {
  position: relative;
  z-index: 1;
  min-width: 0;
  padding-top: 4px;
}

.cd-consult-kicker {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  padding: 6px 12px;
  border: 1px solid rgba(147, 197, 253, 0.3);
  border-radius: 999px;
  background: rgba(147, 197, 253, 0.09);
  color: #bfdbfe;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.cd-consult-copy h2 {
  margin: 0 0 12px;
  color: #fff;
  font-family: var(--ecms-font-display, 'Nunito', system-ui, sans-serif);
  font-size: clamp(1.45rem, 2.2vw, 2rem);
  font-weight: 800;
  letter-spacing: -0.025em;
  line-height: 1.16;
}

.cd-consult-copy > p {
  max-width: 46ch;
  margin: 0 0 20px;
  color: rgba(219, 234, 254, 0.78);
  font-size: 13.5px;
  line-height: 1.72;
}

.cd-consult-points {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin: 0 0 22px;
  padding: 0;
  list-style: none;
}

.cd-consult-points li {
  display: flex;
  align-items: center;
  gap: 9px;
  color: #e3efff;
  font-size: 13px;
  font-weight: 700;
}

.cd-consult-points .anticon {
  color: #6ee7b7;
  font-size: 13px;
}

.cd-consult-phone {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 15px;
  border: 1px solid rgba(147, 197, 253, 0.28);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  color: #fff;
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.03em;
  text-decoration: none;
  transition: background 0.18s ease, border-color 0.18s ease;
}

.cd-consult-phone:hover {
  border-color: rgba(147, 197, 253, 0.6);
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
}

.cd-consult-form {
  position: relative;
  z-index: 1;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  padding: 22px;
  border-radius: 20px;
  background: #fff;
  box-shadow: 0 30px 60px -36px rgba(2, 8, 20, 0.8);
}

.cd-consult-form .lead-form-intro {
  display: none;
}

.cd-consult-form .lead-form {
  width: 100%;
  margin: 0;
}

.cd-consult-form .lead-form-pair {
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
}

.cd-consult-form .ant-form-item {
  margin-bottom: 12px;
}

.cd-consult-form .lead-progress {
  margin-bottom: 14px;
}

.cd-consult-form .lead-section-label {
  margin: 2px 0 8px;
}

.cd-consult-form .lead-form-hint {
  margin: -2px 0 12px;
}

.cd-consult-form .lead-submit.ant-btn-primary {
  height: 48px;
}

/* ------------------------------------------------------------------ */
/* Sticky enroll dock                                                  */
/* ------------------------------------------------------------------ */

.cd-side {
  position: relative;
  min-width: 0;
}

.cd-dock {
  position: sticky;
  top: 96px;
  overflow: hidden;
  padding: 24px;
  border: 1px solid var(--cd-line);
  border-radius: 24px;
  background: var(--cd-surface);
  box-shadow: 0 30px 60px -44px rgba(14, 27, 54, 0.55);
}

.cd-dock-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 18px;
}

.cd-dock-cat {
  color: #7c8ca4;
  font-size: 11.5px;
  font-weight: 700;
}

.cd-price-block {
  padding: 18px;
  border: 1px solid rgba(37, 99, 235, 0.14);
  border-radius: 16px;
  background:
    radial-gradient(320px 140px at 92% 0%, rgba(37, 99, 235, 0.12), transparent 70%),
    linear-gradient(150deg, #f7fbff, #eef6ff);
}

.cd-price-label {
  display: block;
  margin-bottom: 6px;
  color: #7c8ca4;
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.cd-price-row {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 9px;
}

.cd-price {
  color: var(--cd-navy);
  font-family: var(--ecms-font-display, 'Nunito', system-ui, sans-serif);
  font-size: 31px;
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.1;
}

.cd-discount {
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(15, 157, 120, 0.12);
  color: #0b7a5d;
  font-size: 11px;
  font-weight: 800;
}

.cd-price-old {
  display: inline-block;
  margin-top: 4px;
  color: #93a4bb;
  font-size: 13px;
  font-weight: 600;
}

.cd-dock-actions {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin-top: 18px;
}

.cd-page .cd-buy-btn.ant-btn {
  height: 52px;
  border: 0;
  border-radius: 13px;
  background: #1e40af;
  color: #fff;
  font-size: 14.5px;
  font-weight: 800;
  letter-spacing: -0.01em;
  box-shadow: 0 16px 30px -16px rgba(30, 64, 175, 0.8);
  transition: transform 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease;
}

.cd-page .cd-buy-btn.ant-btn:not(:disabled):hover {
  background: #1d4ed8;
  color: #fff;
  transform: translateY(-1px);
  box-shadow: 0 20px 34px -16px rgba(30, 64, 175, 0.85);
}

.cd-page .cd-buy-btn.ant-btn:disabled {
  background: #dbe7f5;
  color: #7c8ca4;
  box-shadow: none;
}

.cd-page .cd-consult-btn.ant-btn,
.cd-page .cd-test-btn.ant-btn {
  height: 46px;
  border-radius: 12px;
  border-color: var(--cd-line-strong);
  color: #33425c;
  font-size: 13px;
  font-weight: 800;
  background: #fff;
  transition: border-color 0.18s ease, color 0.18s ease, background 0.18s ease;
}

.cd-page .cd-consult-btn.ant-btn:hover,
.cd-page .cd-test-btn.ant-btn:hover {
  border-color: var(--cd-blue);
  background: #f4f9ff;
  color: var(--cd-blue-deep);
}

.cd-page .cd-test-btn.ant-btn {
  height: 42px;
  border-style: dashed;
  color: var(--cd-soft);
  font-size: 12px;
}

.cd-dock-includes {
  margin-top: 20px;
  padding-top: 18px;
  border-top: 1px solid #eaf2fb;
}

.cd-dock-includes h3 {
  margin: 0 0 11px;
  color: var(--cd-navy);
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.01em;
}

.cd-dock-includes ul {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.cd-dock-includes li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  color: var(--cd-soft);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.5;
}

.cd-dock-includes .anticon {
  flex: 0 0 auto;
  margin-top: 2px;
  color: var(--cd-mint);
  font-size: 12px;
}

.cd-dock-help {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 18px;
  padding: 13px 15px;
  border-radius: 13px;
  background: #f2f7fd;
}

.cd-dock-help span {
  color: #8394ad;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.cd-dock-help a {
  color: var(--cd-navy);
  font-size: 13px;
  font-weight: 800;
  text-decoration: none;
}

.cd-dock-help a:hover {
  color: var(--cd-blue);
}

/* ------------------------------------------------------------------ */
/* Mobile buy bar                                                      */
/* ------------------------------------------------------------------ */

.cd-buybar {
  display: none;
  position: fixed;
  z-index: 180;
  left: 0;
  right: 0;
  bottom: 0;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 10px 16px calc(10px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--cd-line);
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 -18px 34px -26px rgba(14, 27, 54, 0.5);
  backdrop-filter: blur(16px) saturate(140%);
  -webkit-backdrop-filter: blur(16px) saturate(140%);
}

.cd-buybar-price {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.cd-buybar-price span {
  color: #8394ad;
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.cd-buybar-price strong {
  color: var(--cd-navy);
  font-size: 19px;
  font-weight: 800;
  line-height: 1.1;
}

.cd-page .cd-buybar .ant-btn {
  flex: 0 0 auto;
  height: 46px;
  padding: 0 22px;
  border: 0;
  border-radius: 12px;
  background: #1e40af;
  font-size: 13.5px;
  font-weight: 800;
}

.cd-page .cd-buybar .ant-btn:not(:disabled):hover {
  background: #1d4ed8;
}

/* ------------------------------------------------------------------ */
/* Skeleton                                                            */
/* ------------------------------------------------------------------ */

.cd-skeleton {
  width: min(1320px, calc(100% - 48px));
  margin: 0 auto;
  padding: 26px 0 40px;
}

.cd-skeleton-crumb,
.cd-skeleton-copy span,
.cd-skeleton-cover,
.cd-skeleton-panel {
  position: relative;
  overflow: hidden;
  background: #e6effa;
}

.cd-skeleton-crumb::after,
.cd-skeleton-copy span::after,
.cd-skeleton-cover::after,
.cd-skeleton-panel::after {
  content: '';
  position: absolute;
  inset: 0;
  transform: translateX(-100%);
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.72), transparent);
  animation: cd-shimmer 1.5s infinite;
}

.cd-skeleton-crumb {
  width: 280px;
  height: 14px;
  margin-bottom: 22px;
  border-radius: 999px;
}

.cd-skeleton-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(320px, 0.8fr);
  gap: 52px;
  align-items: center;
  padding: 46px 48px;
  border: 1px solid var(--cd-line);
  border-radius: 34px;
  background: #f8fbff;
}

.cd-skeleton-copy {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.cd-skeleton-copy span {
  border-radius: 10px;
}

.cd-skeleton-copy span:nth-child(1) {
  width: 32%;
  height: 22px;
}

.cd-skeleton-copy span:nth-child(2) {
  width: 88%;
  height: 46px;
}

.cd-skeleton-copy span:nth-child(3) {
  width: 100%;
  height: 16px;
}

.cd-skeleton-copy span:nth-child(4) {
  width: 72%;
  height: 16px;
}

.cd-skeleton-cover {
  aspect-ratio: 4 / 3;
  border-radius: 24px;
}

.cd-skeleton-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 368px;
  gap: 28px;
  margin-top: 28px;
}

.cd-skeleton-panel {
  height: 420px;
  border-radius: 24px;
}

@keyframes cd-shimmer {
  100% {
    transform: translateX(100%);
  }
}

/* ------------------------------------------------------------------ */
/* Error / empty state                                                 */
/* ------------------------------------------------------------------ */

.cd-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: min(680px, calc(100% - 40px));
  min-height: 62vh;
  margin: 0 auto;
  padding: 48px 24px;
  text-align: center;
}

.cd-state-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 76px;
  height: 76px;
  margin-bottom: 10px;
  border: 1px solid rgba(37, 99, 235, 0.18);
  border-radius: 24px;
  background: linear-gradient(155deg, #fff, #eaf3ff);
  color: var(--cd-blue);
  font-size: 30px;
  box-shadow: 0 22px 40px -30px rgba(37, 99, 235, 0.65);
}

.cd-state h1 {
  margin: 0;
  color: var(--cd-navy);
  font-family: var(--ecms-font-display, 'Nunito', system-ui, sans-serif);
  font-size: 26px;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.cd-state p {
  max-width: 44ch;
  margin: 0;
  color: var(--cd-soft);
  font-size: 14px;
  line-height: 1.65;
}

.cd-state-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-top: 16px;
}

.cd-page .cd-state-actions .ant-btn {
  height: 42px;
  border-radius: 11px;
  font-weight: 700;
}

/* ------------------------------------------------------------------ */
/* Responsive                                                          */
/* ------------------------------------------------------------------ */

@media (max-width: 1180px) {
  .cd-hero {
    padding: 40px 36px 42px;
  }

  .cd-hero-inner {
    gap: 36px;
    grid-template-columns: minmax(0, 1.15fr) minmax(290px, 0.85fr);
  }

  .cd-layout,
  .cd-skeleton-grid {
    grid-template-columns: minmax(0, 1fr) 330px;
  }

  .cd-consult {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    padding: 30px;
  }
}

@media (max-width: 1024px) {
  .cd-layout,
  .cd-skeleton-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .cd-side {
    max-width: 560px;
  }

  .cd-dock {
    position: static;
  }
}

@media (max-width: 900px) {
  .cd-page {
    padding-bottom: 104px;
  }

  .cd-crumb-bar,
  .cd-shell,
  .cd-hero,
  .cd-skeleton {
    width: calc(100% - 32px);
  }

  .cd-crumb-bar {
    padding-top: 16px;
  }

  .cd-crumb span[aria-current='page'] {
    display: none;
  }

  .cd-hero {
    margin-top: 14px;
    padding: 32px 28px 34px;
    border-radius: 26px;
  }

  .cd-hero-inner,
  .cd-skeleton-hero {
    grid-template-columns: minmax(0, 1fr);
    gap: 30px;
  }

  .cd-hero-media {
    max-width: 540px;
    width: 100%;
  }

  .cd-cover {
    aspect-ratio: 16 / 9;
  }

  .cd-facts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
  }

  .cd-panel {
    padding: 26px;
  }

  .cd-consult {
    grid-template-columns: minmax(0, 1fr);
    padding: 28px;
  }

  .cd-buybar {
    display: flex;
  }

  .cd-skeleton-hero {
    padding: 32px 28px;
  }

  .cd-layout {
    padding-top: 20px;
  }
}

@media (max-width: 640px) {
  .cd-crumb-bar,
  .cd-shell,
  .cd-hero,
  .cd-skeleton {
    width: calc(100% - 24px);
  }

  .cd-crumb-bar {
    align-items: flex-start;
    gap: 10px;
  }

  .cd-back {
    padding: 7px 11px;
    font-size: 11.5px;
  }

  .cd-hero {
    padding: 24px 20px 26px;
    border-radius: 22px;
  }

  .cd-tags {
    gap: 6px;
    margin-bottom: 14px;
  }

  .cd-chip {
    padding: 4px 9px;
    font-size: 10px;
  }

  .cd-title {
    font-size: clamp(1.65rem, 7.6vw, 2.2rem);
    margin-bottom: 12px;
  }

  .cd-lead {
    margin-bottom: 20px;
    font-size: 14px;
    line-height: 1.65;
  }

  .cd-facts {
    padding-top: 18px;
  }

  .cd-cover {
    border-width: 6px;
    border-radius: 18px;
  }

  .cd-cover-note {
    font-size: 10.5px;
  }

  .cd-tabs {
    gap: 2px;
    padding: 6px;
    border-radius: 13px;
  }

  .cd-tab {
    padding: 9px 12px;
    font-size: 12px;
  }

  .cd-panel {
    margin-top: 14px;
    padding: 20px 16px;
    border-radius: 18px;
  }

  .cd-stack {
    gap: 28px;
  }

  .cd-block + .cd-block {
    padding-top: 26px;
  }

  .cd-block-head {
    grid-template-columns: 40px minmax(0, 1fr);
    gap: 12px;
    margin-bottom: 16px;
  }

  .cd-block-index {
    width: 40px;
    height: 40px;
    border-radius: 12px;
    font-size: 12px;
  }

  .cd-block-head h2 {
    margin-top: 0;
    font-size: 18px;
  }

  .cd-block-head p {
    font-size: 12.5px;
  }

  .cd-prose {
    font-size: 14px;
    line-height: 1.75;
  }

  .cd-outcomes li {
    grid-template-columns: 36px minmax(0, 1fr);
    gap: 11px;
    padding: 12px 13px;
  }

  .cd-outcome-index {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    font-size: 10.5px;
  }

  .cd-outcome-check {
    display: none;
  }

  .cd-outcome-text {
    font-size: 13px;
  }

  .cd-specs {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }

  .cd-spec:nth-child(2) {
    border-top: 1px solid #eaf2fb;
  }

  .cd-chapter-head {
    grid-template-columns: 34px minmax(0, 1fr) 18px;
    gap: 10px;
    padding: 13px 13px;
  }

  .cd-chapter-icon {
    width: 34px;
    height: 34px;
    font-size: 13px;
  }

  .cd-chapter-copy strong {
    font-size: 13px;
  }

  .cd-lesson {
    grid-template-columns: 26px minmax(0, 1fr);
    gap: 9px;
    margin: 0 12px 0 24px;
    padding: 8px 8px;
  }

  .cd-lesson-icon {
    width: 26px;
    height: 26px;
    font-size: 11px;
  }

  .cd-lesson-title {
    font-size: 12.5px;
  }

  .cd-lesson-meta {
    grid-column: 2;
    justify-content: flex-start;
  }

  .cd-session {
    grid-template-columns: 68px minmax(0, 1fr);
    gap: 12px;
    padding: 13px 0;
  }

  .cd-session-date {
    padding: 7px 4px;
    border-radius: 11px;
  }

  .cd-session-date strong {
    font-size: 18px;
  }

  .cd-session-date span {
    font-size: 9px;
  }

  .cd-session-date em {
    font-size: 8.5px;
  }

  .cd-session-number {
    display: none;
  }

  .cd-session-meta {
    gap: 10px;
    font-size: 11.5px;
  }

  .cd-process-step {
    grid-template-columns: 50px minmax(0, 1fr);
    gap: 12px;
    padding: 15px 0;
  }

  .cd-process-num {
    font-size: 27px;
  }

  .cd-process-step h3 {
    font-size: 14px;
  }

  .cd-process-step p {
    font-size: 12.5px;
  }

  .cd-consult {
    gap: 24px;
    margin-top: 20px;
    padding: 22px 18px;
    border-radius: 20px;
  }

  .cd-consult-copy h2 {
    font-size: 1.35rem;
  }

  .cd-consult-copy > p {
    font-size: 12.5px;
  }

  .cd-consult-form {
    padding: 16px;
    border-radius: 16px;
  }

  .cd-dock {
    padding: 20px;
    border-radius: 20px;
  }

  .cd-price {
    font-size: 27px;
  }

  .cd-buybar-price strong {
    font-size: 17px;
  }

  .cd-page .cd-buybar .ant-btn {
    height: 42px;
    padding: 0 16px;
    font-size: 12.5px;
  }

  .cd-skeleton-hero {
    padding: 26px 20px;
    border-radius: 22px;
  }

  .cd-skeleton-copy span:nth-child(2) {
    height: 34px;
  }

  .cd-skeleton-panel {
    height: 280px;
  }
}

@media (max-width: 480px) {
  .cd-facts {
    grid-template-columns: minmax(0, 1fr);
    gap: 11px;
  }

  .cd-fact-icon {
    width: 34px;
    height: 34px;
    font-size: 14px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cd-page *,
  .cd-page *::before,
  .cd-page *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
  }
}

`;

const { Content, Footer } = Layout;

const PublicLayout = () => {
  const { t } = useTranslation();

  return (
    <>
      <style>{publicStyles}</style>
      <Layout style={{ minHeight: '100vh', background: 'var(--ecms-cream, #f2f7fd)' }}>
      <PublicHeader />
      <Content style={{ background: 'var(--ecms-cream, #f2f7fd)' }}>
        <Outlet />
      </Content>
      <Footer className="public-footer">
        <div className="public-footer-inner">
          <div className="public-footer-brand">
            <Link to="/" className="public-footer-logo">
              <img src={ecmsWordmark} alt="ECMS" width="114" height="27" />
            </Link>
            <p>
              {t('public.footer.description', 'Trung tâm Anh ngữ ECMS — lộ trình cá nhân hóa từ A1 đến C2, đồng hành cùng bạn trên mọi mục tiêu học tập.')}
            </p>
          </div>

          <nav className="public-footer-nav" aria-label={t('public.footer.nav', 'Liên kết chân trang')}>
            {PUBLIC_MENU.map((item) => (
              <Link key={item.key} to={item.path || '/'}>
                {t(`public.nav.${item.key === '/' ? 'home' : item.key.slice(1)}`, item.label)}
              </Link>
            ))}
          </nav>

          <div className="public-footer-contact">
            <span>
              <PhoneOutlined /> 1900 8888
            </span>
            <span>
              <MailOutlined /> contact@ecms.edu.vn
            </span>
            <span>
              <EnvironmentOutlined /> {t('public.footer.address', 'Quận 9, TP. Hồ Chí Minh')}
            </span>
          </div>
        </div>

        <div className="public-footer-bottom">
          <span>© 2026 ECMS. All rights reserved.</span>
          <span>{t('public.footer.tagline', 'Học đúng lộ trình · Đi đúng mục tiêu')}</span>
        </div>
      </Footer>
      </Layout>
    </>
  );
};

export default PublicLayout;
