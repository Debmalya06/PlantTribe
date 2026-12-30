import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowUp,
  BatteryFull,
  BookOpen,
  Camera,
  Check,
  ChevronLeft,
  Droplets,
  House,
  ImagePlus,
  Leaf,
  LoaderCircle,
  MessageCircle,
  Pause,
  Play,
  ScanLine,
  Signal,
  Wifi,
  X,
  Zap,
} from "lucide-react";
import "./plant-demo.css";

const photo = "/plants/36-0.jpg";
const tasks = [
  "Check soil moisture",
  "Check pot drainage",
  "Find bright, indirect light",
  "Monitor yellow leaves",
];
const question = "Should I water today?";
function Picture() {
  return <img src={photo} alt="" draggable={false} />;
}
function Scan({ time }) {
  const camera = time < 70;
  const status =
    time < 86
      ? "Analyzing leaf image…"
      : time < 101
        ? "Identifying plant…"
        : time < 115
          ? "Checking visible symptoms…"
          : "Check complete";
  return (
    <div className={"pd-lens " + (camera ? "pd-camera" : "pd-scan")}>
      <Picture />
      <div className="pd-focus" />
      {camera ? (
        <>
          <div className="pd-tools">
            <X />
            <Zap />
          </div>
          <div className="pd-shutter">
            <Picture />
            <i className={time >= 62 ? "pd-touch" : ""} />
            <Camera />
          </div>
          {time >= 65 && <div className="pd-flash" />}
        </>
      ) : (
        <>
          <div className="pd-beam" />
          <div className="pd-analysis">
            {time < 115 ? <LoaderCircle /> : <Check />}
            {status}
          </div>
        </>
      )}
    </div>
  );
}
function Findings({ time }) {
  return (
    <div className={"pd-sheet " + (time >= 170 ? "pd-scroll" : "")}>
      <Picture />
      <h4>
        <Leaf />
        Money Plant / Pothos
      </h4>
      <em>Epipremnum aureum</em>
      {time >= 131 && (
        <div className="pd-enter">
          <b>Sample diagnosis</b>
          <strong>Possible moisture stress</strong>
          <p>
            Yellow leaves can follow overwatering or poor drainage. A photo
            alone can’t confirm the cause.
          </p>
        </div>
      )}
      {time >= 150 && (
        <div className="pd-enter">
          <b>Recommended care</b>
          {tasks.map((task, i) => (
            <div key={task} className="pd-task">
              <i>{time >= 181 + i * 7 && i < 2 && <Check />}</i>
              {task}
            </div>
          ))}
          <div className={"pd-action " + (time >= 199 ? "pd-touch" : "")}>
            {time >= 204 ? "Saved to your garden journal" : "Save to journal"}
          </div>
        </div>
      )}
    </div>
  );
}
function Scene({ time, scene }) {
  if (scene === 0)
    return (
      <div className="pd-intro">
        <Picture />
        <h4>Scan your plant.</h4>
        <p>Understand what your leaves are telling you.</p>
        <div className={"pd-action " + (time >= 25 ? "pd-touch" : "")}>
          <ScanLine />
          Start scan
        </div>
        <b>
          <ImagePlus />
          Upload photo
        </b>
      </div>
    );
  if (scene === 1) return <Scan time={time} />;
  if (scene === 2) return <Findings time={time} />;
  if (scene === 3)
    return (
      <div className="pd-journal">
        <Picture />
        <h4>Money Plant</h4>
        <b>
          <Check />
          Saved to your garden journal
        </b>
        <strong>
          <Droplets /> Check soil moisture
        </strong>
        <p>Tomorrow · 9 AM</p>
        <div className={"pd-action " + (time >= 232 ? "pd-touch" : "")}>
          {time >= 237 ? "Reminder set" : "Set reminder"}
        </div>
      </div>
    );
  return (
    <div className="pd-chat">
      <b>
        <Picture />
        Money Plant
      </b>
      <p>How can I help with your pothos?</p>
      {time >= 268 && <p className="pd-enter">{question}</p>}
      {time >= 275 && (
        <p className="pd-enter">
          Feel the top layer of soil. If it’s still damp, wait and check again
          tomorrow.
        </p>
      )}
      <div>
        {time < 268
          ? question.slice(0, Math.floor((time - 250) * 1.2))
          : "Ask about your plant…"}
        <ArrowUp />
      </div>
    </div>
  );
}
export default function PlantDemo() {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const [choice, play] = useState(null);
  const [visible, show] = useState(true);
  const [time, tick] = useState(0);
  const playing = choice ?? !reduced;
  const active = playing && visible;
  useEffect(() => {
    let inView = true;
    const update = () => show(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    observer.observe(ref.current);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => tick((t) => (t + 1) % 300), 100);
    return () => clearInterval(timer);
  }, [active]);
  const scene =
    time < 30 ? 0 : time < 120 ? 1 : time < 210 ? 2 : time < 250 ? 3 : 4;
  const camera = scene === 1 && time < 70;
  return (
    <figure className="plant-demo" ref={ref} data-running={active}>
      <div className="pd-device" aria-hidden="true">
        <div className={"pd-screen " + (camera ? "pd-black" : "")}>
          <div className="pd-status">
            9:41
            <i />
            <Signal />
            <Wifi />
            <BatteryFull />
          </div>
          {!camera && (
            <div className="pd-title">
              <ChevronLeft />
              {
                [
                  "Plant Doctor",
                  "Plant Doctor",
                  "Plant Doctor",
                  "My garden",
                  "Garden assistant",
                ][scene]
              }
              <span>Demo</span>
            </div>
          )}
          <div className="pd-view">
            <AnimatePresence initial={false}>
              <motion.div
                className="pd-scene"
                key={scene}
                initial={{ x: "18%", opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: "-15%", opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.32, ease: "easeOut" }}
              >
                <Scene time={time} scene={scene} />
              </motion.div>
            </AnimatePresence>
          </div>
          {scene !== 1 && (
            <div className="pd-nav">
              <House />
              <Leaf />
              <ScanLine />
              <BookOpen />
              <MessageCircle />
            </div>
          )}
          <div className="pd-gesture" />
        </div>
      </div>
      <figcaption>
        The PlantTribe experience
        <button
          className="bare"
          aria-label={playing ? "Pause plant demo" : "Play plant demo"}
          onClick={() => play(!playing)}
        >
          {playing ? <Pause /> : <Play />}
        </button>
      </figcaption>
      <span className="sr-only">
        Sample walkthrough of scanning a pothos, reviewing possible moisture
        stress, saving a journal entry, setting a care reminder and asking the
        garden assistant.
      </span>
    </figure>
  );
}
