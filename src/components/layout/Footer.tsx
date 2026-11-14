import { Link } from "react-router-dom";
import { Facebook, Instagram, Youtube, Mail } from "lucide-react";
import logo from "@/assets/desiherald-logo-new.png";
import NewsSubscribeForm from "@/components/news/NewsSubscribeForm";

const Footer = () => {
  const cols = [
    { title: "Discover", links: ["Restaurants", "Events", "Deals", "Jobs", "Videos"] },
    { title: "For Business", links: ["List Your Business", "Promote a Deal", "Post a Job", "Advertise", "Pricing"] },
    { title: "Community", links: ["News", "Editorial", "Submit a Story", "Newsletter", "Contact"] },
    { title: "Company", links: ["About", "Careers", "Privacy", "Terms", "Help Center"] },
  ];
  return (
    <footer className="bg-secondary text-secondary-foreground mt-12 md:mt-20">
      <div className="container py-10 md:py-14">
        <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-6 gap-6 md:gap-10">
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white inline-flex p-3 rounded-lg w-fit">
              <img src={logo} alt="DesiHerald — The South Asian Community Network" className="h-12 w-auto object-contain" />
            </div>
            <p className="text-sm opacity-70 max-w-xs">
              Discover South Asian community businesses, events, deals, jobs, and stories.
            </p>
            <div className="pt-1">
              <p className="text-xs font-semibold uppercase tracking-wider opacity-90 mb-2">DesiHerald News in your inbox</p>
              <NewsSubscribeForm source="site_footer" variant="footer" />
            </div>
            <div className="flex gap-2">
              {[Facebook, Instagram, Youtube, Mail].map((Icon, i) => (
                <a key={i} href="#" className="h-9 w-9 grid place-items-center rounded-full bg-white/10 hover:bg-primary transition-smooth">
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>
          {cols.map((c) => (
            <div key={c.title}>
              <h4 className="font-semibold text-secondary-foreground mb-3 text-sm uppercase tracking-wider opacity-90">{c.title}</h4>
              <ul className="space-y-2">
                {c.links.map((l) => (
                  <li key={l}><Link to="/" className="text-sm opacity-70 hover:opacity-100 hover:text-primary-glow transition-smooth">{l}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-8 pt-4 md:mt-12 md:pt-6 border-t border-white/10 flex flex-col sm:flex-row gap-3 items-center justify-between text-xs opacity-60">
          <span>© {new Date().getFullYear()} DesiHerald. All rights reserved.</span>
          <span>
            Powered by{" "}
            <a
              href="https://admarkdigital.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium underline underline-offset-2 hover:opacity-100"
            >
              AdmarkDigital
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
