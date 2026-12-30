import { Link } from "react-router-dom";
import { ArrowRight, Sun, ScanLine, ArrowUpRight, Sprout } from "lucide-react";
import { motion } from "motion/react";
import { useData, M, Cards, session } from "./ui";
import { useState } from "react";
import { categories } from "./Library";
export function About({ farmerEnabled }) {
  return (
    <>
      <section className="feature">
        <div>
          <small>About PlantTribe</small>
          <h1>Grow together. Thrive naturally.</h1>
          <p>
            PlantTribe is a shared gardening platform for people tending a few
            pots at home or growing a larger garden. It brings plant care, crop
            health and a grower marketplace into one place.
          </p>
          <Link className="btn" to={session() ? "/overview" : "/register"}>
            {session() ? "Open my workspace" : "Join PlantTribe"} <ArrowRight />
          </Link>
        </div>
        <img
          src="/plants/about.jpg"
          alt="Grower watering rows of young crops"
        />
      </section>
      <section className="aboutText">
        <h2>From planting to harvest</h2>
        <p>
          Start by matching a plant to your climate and available light. Record
          its planting date, photograph new growth and keep notes in a private
          garden journal. Set reminders for watering, fertilising, repotting and
          harvest. Logging a watering recalculates the next due date from the
          interval you choose.
        </p>
        <h2>What does Plant Doctor do?</h2>
        <p>
          Plant Doctor is a tool for gardeners. Describe a change in leaf
          colour, spots or wilting to check possible causes. When the image
          model is connected, it can also analyse leaf photos for supported
          crops. These suggestions are a starting point for inspection. Check
          persistent or spreading symptoms with a local horticulturist.
        </p>
        <Link to="/doctor">
          Explore Plant Doctor <ArrowRight />
        </Link>
        <h2>Who uses PlantTribe?</h2>
        <dl>
          {[
            [
              "Gardeners",
              "Plan daily care, learn about plants, save products and follow orders from growers.",
            ],
            ...(farmerEnabled
              ? [
                  [
                    "Farmers",
                    "Keep crop records, list seeds and supplies, update stock and track sales and shipments.",
                  ],
                ]
              : []),
            [
              "Administrators",
              "Manage accounts, review reported listings, publish gardening guides and monitor orders and payments. Access is assigned to authorised team members.",
            ],
          ].map(([role, text]) => (
            <div className="line" key={role}>
              <dt>{role}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
        <h2>Buying from growers</h2>
        <p>
          Compare prices in rupees and check the unit, seller and available
          stock before ordering. Products from different sellers can travel in
          separate shipments. Checkout currently uses Razorpay test mode.
        </p>
        <Link to="/market">
          Browse the marketplace <ArrowRight />
        </Link>
      </section>
    </>
  );
}
export function DoctorIntro() {
  return (
    <section className="feature">
      <img src="/11.jpg" alt="Seedlings in a nursery" />
      <div>
        <small>Plant health</small>
        <h1>Plant Doctor</h1>
        <p>
          A plant health tool for gardeners. Check symptoms or analyse a leaf
          photo when image analysis is available. Save the result in your garden
          journal.
        </p>
        {session() ? (
          <Link className="btn" to="/overview">
            Back to administration
          </Link>
        ) : (
          <Link className="btn" to="/login" state={{ next: "/doctor" }}>
            Sign in to check a plant
          </Link>
        )}
        <p>
          <Link to="/about">Learn about the three account roles</Link>
        </p>
      </div>
    </section>
  );
}
export function Guides() {
  let guides = useData("/guides"),
    [q, set] = useState("");
  return (
    <>
      <h1>Gardening guides</h1>
      <input
        placeholder="Search guides"
        aria-label="Search guides"
        onChange={(e) => set(e.target.value)}
      />
      {guides
        .filter((x) =>
          (x.title + x.details).toLowerCase().includes(q.toLowerCase()),
        )
        .map((g) => (
          <article className="line" key={g.id}>
            <h3>{g.title}</h3>
            <p>{g.details}</p>
          </article>
        ))}
    </>
  );
}
export default function Home() {
  let items = useData(M + "products"),
    guides = useData("/guides");
  let month = new Date().getMonth();
  return (
    <>
      <section className="hero">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.35 }}
        >
          <small>
            <Sprout /> Grow together. Thrive naturally.
          </small>
          <h1>
            Every plant
            <br />
            deserves a little
            <br />
            <em>more care.</em>
          </h1>
          <p>
            Keep track of your garden, spot leaf problems early and shop for
            essentials from local growers.
          </p>
          <div className="row">
            <Link className="btn" to={session() ? "/plants" : "/register"}>
              Start your garden <ArrowRight />
            </Link>
            <Link className="btn outline" to="/market">
              Explore marketplace
            </Link>
          </div>
        </motion.div>
        <div className="heroPhoto">
          <img
            src="/7.jpg"
            alt="Young seedlings emerging from dark soil in morning light"
          />
          <aside>
            <Sun />
            <div>
              <b>Seasonal tip</b>
              <span>
                {month === 11 || month <= 1
                  ? "In cooler weather, check soil before watering."
                  : month < 5
                    ? "Water early, before the heat of the day."
                    : "After heavy rain, empty standing water from trays."}
              </span>
            </div>
          </aside>
        </div>
      </section>
      <section className="band">
        <div className="row between">
          <h2>Explore by plant type</h2>
          <Link to="/explore">
            View all plants <ArrowRight />
          </Link>
        </div>
        <div className="cards types plantTypes">
          {categories.map((name, i) => (
            <Link key={i} to={"/explore?type=" + encodeURIComponent(name)}>
              <img src={"/plants/" + [33, 1, 6, 45, 32, "tulsi-0"][i] + ".jpg"} alt="" />
              <h3>
                {name}
                <ArrowUpRight />
              </h3>
            </Link>
          ))}
        </div>
      </section>
      {items.length > 0 && (
        <section>
          <h2>Fresh from the marketplace</h2>
          <Cards items={items.slice(0, 4)} />
        </section>
      )}
      <section className="feature dark">
        <img src="/11.jpg" alt="Young plants in individual pots" />
        <div>
          <small>
            <ScanLine /> Plant Doctor
          </small>
          <h2>What are your leaves telling you?</h2>
          <p>
            Describe the symptoms or check a leaf photo when image analysis is
            connected.
          </p>
          <Link className="btn" to="/doctor">
            Open Plant Doctor <ArrowRight />
          </Link>
        </div>
      </section>
      <section>
        <h2>From the gardening guides</h2>
        {guides.slice(0, 3).map((g) => (
          <Link className="line between" key={g.id} to="/guides">
            {g.title}
            <ArrowUpRight />
          </Link>
        ))}
      </section>
      <section id="about" className="feature">
        <div>
          <h2>About PlantTribe</h2>
          <p>
            PlantTribe helps home gardeners grow. Keep a private garden journal,
            discover practical care routines and buy supplies directly from the
            people who grow and sell them.
          </p>
          <Link className="btn outline" to="/about">
            More about PlantTribe <ArrowRight />
          </Link>
        </div>
        <img src="/4.jpg" alt="Farm produce at a market" />
      </section>
    </>
  );
}
