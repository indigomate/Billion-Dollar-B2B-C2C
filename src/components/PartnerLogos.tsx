import React from 'react';
import { LogoLoop } from './ui/LogoLoop';
import { 
  SiGoogle, 
  SiMeta, 
  SiGithub, 
  SiNetflix, 
  SiVercel, 
  SiApple, 
  SiUber, 
  SiAirbnb, 
  SiStripe, 
  SiOpenai 
} from 'react-icons/si';

const partnerLogos = [
  { node: <SiGoogle />, title: "Google" },
  { node: <SiMeta />, title: "Meta" },
  { node: <SiGithub />, title: "GitHub" },
  { node: <SiNetflix />, title: "Netflix" },
  { node: <SiVercel />, title: "Vercel" },
  { node: <SiApple />, title: "Apple" },
  { node: <SiUber />, title: "Uber" },
  { node: <SiAirbnb />, title: "Airbnb" },
  { node: <SiStripe />, title: "Stripe" },
  { node: <SiOpenai />, title: "OpenAI" },
];

export function PartnerLogos() {
  return (
    <div className="py-12 border-y border-gray-100 bg-white/50 backdrop-blur-sm overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8">
        <p className="text-center text-sm font-semibold text-gray-400 uppercase tracking-widest">
          Insiders from world-class teams are here to help
        </p>
      </div>
      <div className="relative h-12">
        <LogoLoop
          logos={partnerLogos}
          speed={40}
          direction="left"
          logoHeight={32}
          gap={80}
          fadeOut
          fadeOutColor="#F8F9FA"
          className="text-gray-400"
        />
      </div>
    </div>
  );
}
