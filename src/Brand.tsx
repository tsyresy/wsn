export default function Brand({mobile = false}: {mobile?: boolean}) {
  return (
    <a className={mobile ? 'brand mobile-brand' : 'brand'} href="/" aria-label="Accueil Woosensi">
      <span className="logo-crop"><img src="/woosensi-logo.png" alt=""/></span>
      <span className="brand-name">woosensi<span className="brand-dot">.</span></span>
    </a>
  );
}
