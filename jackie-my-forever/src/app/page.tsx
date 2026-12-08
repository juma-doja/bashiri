import Footer from "@/components/Footer";
import Hero from "@/components/Hero";
import LoveReasons from "@/components/LoveReasons";
import Memories from "@/components/Memories";
import MusicPlayer from "@/components/MusicPlayer";
import Navbar from "@/components/Navbar";
import SecretLetter from "@/components/SecretLetter";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#10070b] text-white">
      <Navbar />
      <Hero />
      <Memories />
      <LoveReasons />
      <SecretLetter />
      <Footer />
      <MusicPlayer />
    </main>
  );
}
