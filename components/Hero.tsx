import Image from "next/image";


export default function Hero() {
  return <section className="relative isolate overflow-hidden bg-[#10231e] text-white">
    <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-[#bda27b]" />
    <header className="wrap-wide relative z-10 flex items-center justify-between gap-4 border-b border-white/20 py-6 lg:py-8">
      <a href="/" aria-label="JD's Horse Ranch home" className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center border border-[#c3a579] font-editorial text-[22px] text-[#f6e5c7]">JD</span>
        <span className="flex flex-col gap-1"><span className="text-[13px] font-semibold uppercase tracking-[.18em]">Horse Ranch</span><span className="text-[9px] uppercase tracking-[.26em] text-[#dbc6a4]">Fairburn · Georgia</span></span>
      </a>
      <nav aria-label="Primary navigation" className="hidden gap-6 text-[11px] font-semibold uppercase tracking-[.16em] text-stone-100 md:flex">
        <a href="/horse-studio" className="hover:text-[#efd5a7]">3D Pasture</a>
        <a href="#about-ranch" className="hover:text-[#efd5a7]">Our Ranch</a>
        <a href="#experiences" className="hover:text-[#efd5a7]">Experiences</a>
        <a href="#gallery" className="hover:text-[#efd5a7]">Gallery</a>
        <a href="#plan-visit" className="hover:text-[#efd5a7]">Visit</a>
      </nav>
      <a href="tel:+14049812361" className="hidden border border-white/60 px-5 py-3 text-[11px] font-bold uppercase tracking-[.16em] hover:bg-white hover:text-[#183329] md:inline-flex">Call to Book</a>
      <nav aria-label="Quick mobile navigation" className="ml-auto flex items-center gap-2 md:hidden">
        <a href="/horse-studio" className="px-2 py-3 text-[10px] font-bold uppercase tracking-widest text-[#e6cfa9] hover:text-white">Explore</a>
        <a href="tel:+14049812361" className="border border-white/60 px-3 py-3 text-[10px] font-bold uppercase tracking-widest hover:bg-white hover:text-[#183329]">Call JD</a>
      </nav>
    </header>
    <div className="wrap-wide relative z-10 mt-7">
      <a href="/horse-studio" className="group flex min-h-[72px] flex-wrap items-center justify-between gap-4 border border-[#d8bc90]/55 bg-[#183b2d] px-6 py-5 text-[#f8ead4] transition-colors hover:bg-[#29513f] sm:px-8">
        <span><span className="block text-[10px] font-bold uppercase tracking-[.21em] text-[#debb87]">Now in 3D · The Pasture Experience</span><span className="font-editorial mt-1 block text-xl sm:text-2xl">Choose a barn. Watch the horses walk. Discover JD&apos;s ranch.</span></span>
        <span className="text-xs font-bold uppercase tracking-[.12em]">Enter the interactive pasture ↗</span>
      </a>
    </div>
    <div className="wrap-wide relative z-10 grid items-center gap-10 py-12 sm:py-16 lg:min-h-[720px] lg:grid-cols-[1.05fr_.95fr] lg:gap-16 lg:py-20">
      <div>
        <div className="mb-7 flex items-center gap-4"><span className="rule-brass" /><p className="overline text-[#ebd3ab]">Horseback riding near Atlanta · Fairburn, GA</p></div>
        <h1 className="font-editorial text-[clamp(3rem,5.5vw,6.6rem)] leading-[1.04] tracking-[-.05em]">Horseback riding<br />near Atlanta.<br /><em className="font-normal text-[#e6cfa9]">Far from ordinary.</em></h1>
        <p className="mt-7 max-w-[590px] text-base leading-8 text-[#f4f1ec]/90 sm:text-lg">Looking for a first ride, a guided trail experience, or a day to remember? Find it at JD&apos;s Horse Ranch in Fairburn, Georgia. Talk directly with JD about your riders, available dates, and what to expect.</p>
        <div className="mt-9 flex flex-wrap items-center gap-6">
          <a href="tel:+14049812361" className="cta-light">Call JD about your ride <span aria-hidden="true">↗</span></a>
          <a href="#experiences" className="border-b border-white/70 pb-1 text-xs font-bold uppercase tracking-[.15em] hover:text-[#e6cfa9]">Compare rides &amp; prices</a>
        </div>
        <p className="mt-6 max-w-lg text-sm leading-6 text-[#eee7d9]">New to horses? You can ask questions before booking. Visits are by appointment only, with no walk-ins.</p>
      </div>
      <figure className="min-w-0">
        <div className="relative aspect-[6/5] overflow-hidden bg-[#304b3f] shadow-[0_35px_95px_-55px_rgba(0,0,0,.8)] lg:aspect-[4/5]">
          <Image
            src="/photos/guest-2025-ride.webp"
            alt="A ranch guest in a white cowboy hat riding a black-and-white horse in a sunny green paddock"
            fill
            priority
            fetchPriority="high"
            sizes="(max-width: 1024px) 100vw, 45vw"
            className="object-cover object-center"
          />
        </div>
        <figcaption className="mt-4 border-l border-[#bda27b] pl-4 text-xs leading-6 text-[#d4dfd5]">A real guest riding at JD&apos;s Horse Ranch · April 2025. Photo: <a className="underline underline-offset-2" href="https://www.lemon8-app.com/@carla.marie.mills/7493317959583367723" target="_blank" rel="noopener noreferrer">@carla.marie.mills</a>.</figcaption>
      </figure>
    </div>
    <div className="wrap-wide relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/20 py-6 text-[10px] font-semibold uppercase tracking-[.18em] text-stone-200">
      <span>7555 Jones Road · Fairburn, GA</span><span>Speak directly with JD · (404) 981-2361</span><a href="#about-ranch" className="hidden md:inline-flex">Discover the ranch ↓</a>
    </div>
  </section>;
}
