import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import SavedCollection from "@/components/saves/SavedCollection";
export default function SavedListings() {
  return <div className="min-h-screen bg-background pb-16 lg:pb-0"><main className="container py-6 min-w-0"><Link to="/marketplace" className="inline-flex items-center gap-1 text-sm text-primary"><ArrowLeft className="h-4 w-4"/>Back to Marketplace</Link><h1 className="text-2xl font-bold my-4">My Saved Listings</h1><SavedCollection onlyModule="marketplace"/></main><Footer/><MobileNav/></div>;
}
