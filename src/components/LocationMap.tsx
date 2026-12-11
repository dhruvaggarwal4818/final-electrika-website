import React from "react";
import styles from "./LocationMap.module.css";

// Google Maps embed for the Electrika Inc. business listing (from Maps → Share → Embed a map).
const MAP_EMBED_SRC =
  "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3507.7064792745327!2d77.02648997528232!3d28.458263275760796!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x390d18373d646209%3A0x668c8c21d6229400!2sElectrika%20Inc.!5e0!3m2!1sen!2sin!4v1796989764805!5m2!1sen!2sin";

export default function LocationMap() {
  return (
    <section className={styles.mapSection} aria-labelledby="location-heading">
      <div className={styles.header}>
        <p className={styles.eyebrow}>Visit Us</p>
        <h2 id="location-heading" className={styles.title}>
          Find Our Store in Gurugram
        </h2>
        <p className={styles.subtitle}>
          Drop by to see products, discuss your requirement or collect your order.
        </p>
      </div>

      <div className={styles.mapFrame}>
        <iframe
          src={MAP_EMBED_SRC}
          title="Map showing Electrika Inc. store location in Sadar Bazaar, Gurugram"
          className={styles.iframe}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>
    </section>
  );
}
