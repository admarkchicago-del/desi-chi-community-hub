import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import NearMe from "@/components/directory/NearMe";

const NearMePage = () => (
  <div className="min-h-screen bg-background pb-16 lg:pb-0">
    <Header />
    <main>
      <NearMe />
    </main>
    <Footer />
    <MobileNav />
  </div>
);

export default NearMePage;
