import React from "react";
import { Link } from "react-router-dom";
import "./ExplorePage.css";
import { IconArrowRight } from "./Icons.jsx";

const timeAndColour = [
  {
    title: "Explore by Time",
    image: "https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?w=900",
    description: "Discover art across different historical periods.",
    link: "/?sort=newest",
  },
  {
    title: "Explore by Colour",
    image: "https://images.unsplash.com/photo-1549490349-8643362247b5?w=900",
    description: "Discover artworks through beautiful colours.",
    link: "/?color=blue",
  },
];

const themes = [
  {
    title: "Abstract Expressionism",
    description: "Discover art beyond traditional forms.",
    image: "https://images.unsplash.com/photo-1541961017774-22349e4a1262?w=700",
  },
  {
    title: "The World of Sculpture",
    description: "Explore creativity through three-dimensional art.",
    image: "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=700",
  },
  {
    title: "Modern Art",
    description: "Discover the evolution of modern creativity.",
    image: "https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?w=700",
  },
];

const collections = [
  {
    title: "The Art Collection",
    image: "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=500",
  },
  {
    title: "Colourful Expressions",
    image: "https://images.unsplash.com/photo-1549490349-8643362247b5?w=500",
  },
  {
    title: "Creative Perspectives",
    image: "https://images.unsplash.com/photo-1541961017774-22349e4a1262?w=500",
  },
  {
    title: "Art Through Time",
    image: "https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?w=500",
  },
  {
    title: "Beyond the Canvas",
    image: "https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?w=500",
  },
];

const popularTopics = [
  {
    title: "Abstract Art",
    image: "https://images.unsplash.com/photo-1541961017774-22349e4a1262?w=500",
  },
  {
    title: "Contemporary Art",
    image: "https://images.unsplash.com/photo-1549490349-8643362247b5?w=500",
  },
  {
    title: "Fine Art",
    image: "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=500",
  },
  {
    title: "Architecture",
    image: "https://images.unsplash.com/photo-1487958449943-2429e8be8625?w=500",
  },
  {
    title: "Photography",
    image: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=500",
  },
  {
    title: "Sculpture",
    image: "https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?w=500",
  },
  {
    title: "Digital Art",
    image: "https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?w=500",
  },
  {
    title: "Impressionism",
    image: "https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?w=500",
  },
  {
    title: "Portrait Art",
    image: "https://images.unsplash.com/photo-1579783901586-d88db74b4fe4?w=500",
  },
  {
    title: "Classical Art",
    image: "https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?w=500",
  },
];

function ExplorePage() {
  function scrollToPopularTopics() {
    document.getElementById("popular-topics")?.scrollIntoView({
      behavior: "smooth",
    });
  }

  return (
    <div className="explore-page">
      <section className="explore-intro">
        <span>DISCOVER SOMETHING NEW</span>
        <h1>Explore the World of Art</h1>
        <p>
          Discover beautiful artworks, explore creative movements
          and uncover the stories behind artistic masterpieces.
        </p>
      </section>

      <section className="explore-main-section">
        <div className="explore-heading">
          <h2>Explore by Time and Colour</h2>
          <p>Discover art through different perspectives.</p>
        </div>

        <div className="time-colour-grid">
          {timeAndColour.map((item) => (
            <Link to={item.link} className="time-colour-card" key={item.title}>
              <img src={item.image} alt="" />
              <div className="time-colour-overlay">
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <span className="explore-card-cta">Explore <IconArrowRight size={16} /></span>
              </div>
            </Link>
          ))}
        </div>

        <div className="explore-subheading">
          <h3>Themes</h3>
          <a href="#popular-topics" className="explore-view-all">View all <IconArrowRight size={14} /></a>
        </div>

        <div className="theme-grid">
          {themes.map((theme) => (
            <article className="theme-card" key={theme.title}>
              <img src={theme.image} alt="" />
              <div className="theme-overlay">
                <h3>{theme.title}</h3>
                <p>{theme.description}</p>
                <Link to={`/?q=${encodeURIComponent(theme.title)}`}>Discover</Link>
              </div>
            </article>
          ))}
        </div>

        <div className="explore-subheading">
          <h3>Collections</h3>
          <a href="#collections" className="explore-view-all">View all <IconArrowRight size={14} /></a>
        </div>

        <div className="collections-row" id="collections">
          {collections.map((collection) => (
            <Link
              className="collection-item"
              key={collection.title}
              to={`/?q=${encodeURIComponent(collection.title)}`}
            >
              <img src={collection.image} alt="" />
              <h4>{collection.title}</h4>
            </Link>
          ))}
        </div>
      </section>

      <section className="weekly-highlights">
        <div className="weekly-content">
          <span>ARTMIND PRESENTS</span>
          <h2>Weekly Highlights</h2>
          <p>
            Discover remarkable artworks and inspiring
            creative stories selected for this week.
          </p>
          <button onClick={scrollToPopularTopics} type="button">
            Explore Highlights
          </button>
        </div>
      </section>

      <section className="popular-section" id="popular-topics">
        <div className="explore-heading">
          <h2>Popular Topics</h2>
          <p>Explore the subjects inspiring art lovers everywhere.</p>
        </div>

        <div className="popular-grid">
          {popularTopics.map((topic) => (
            <Link
              className="popular-card"
              key={topic.title}
              to={`/?q=${encodeURIComponent(topic.title)}`}
            >
              <img src={topic.image} alt="" />
              <div className="popular-overlay">
                <h3>{topic.title}</h3>
                <span className="explore-card-cta">Explore topic <IconArrowRight size={14} /></span>
              </div>
            </Link>
          ))}
        </div>

        <div className="explore-more">
          <Link to="/#collection">Discover More Topics</Link>
        </div>
      </section>
    </div>
  );
}

export default ExplorePage;
