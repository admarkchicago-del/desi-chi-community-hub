import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import PostYourNeed from "@/pages/dashboard/PostYourNeed";

const PostYourNeedPublic = () => {
  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main className="container py-8">
        <PostYourNeed />
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default PostYourNeedPublic;
