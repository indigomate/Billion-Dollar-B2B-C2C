import { FileText, BellRing, Video } from "lucide-react";
import { motion } from "motion/react";

export function Features() {
  const specs = [
    {
      icon: <FileText className="w-6 h-6 text-gray-600" />,
      title: "Verified Blueprints",
      desc: "Deep dive into successful resume mods and interview timelines."
    },
    {
      icon: <BellRing className="w-6 h-6 text-[#107A65]" />,
      title: "Intake Monitoring",
      desc: "Daily summaries of active global corporate and university entries."
    },
    {
      icon: <Video className="w-6 h-6 text-[#0F2934]" />,
      title: "Direct Screening",
      desc: "Single-click booking via integrated calendar slots for mock interviews."
    }
  ];

  return (
    <section id="how-it-works" className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 bg-white shrink-0">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <motion.h2 
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-xs md:text-sm font-medium uppercase tracking-[0.2em] text-[#107A65] mb-4"
          >
            Capabilities
          </motion.h2>
          <motion.h3 
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#0F2934] tracking-tight px-4"
          >
            A platform built for <br className="hidden sm:block" /> the elite candidate.
          </motion.h3>
        </div>

        <motion.div 
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          variants={{
            hidden: { opacity: 0 },
            visible: {
              opacity: 1,
              transition: {
                staggerChildren: 0.15
              }
            }
          }}
          className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-10"
        >
          {specs.map((spec, idx) => (
            <motion.div 
              key={idx}
              variants={{
                hidden: { opacity: 0, y: 30 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" } }
              }}
              className="bg-white p-8 md:p-10 rounded-xl shadow-[0_4px_20px_rgba(0,0,0,0.03)] border border-gray-100 hover:shadow-[0_10px_40px_rgba(0,0,0,0.06)] transition-all group flex flex-col items-center text-center sm:items-start sm:text-left hover:-translate-y-2"
            >
              <div className={`w-14 h-14 rounded-xl flex items-center justify-center mb-5 transition-colors ${
                idx === 0 ? "bg-gray-100/10 text-gray-600" :
                idx === 1 ? "bg-[#107A65]/10 text-[#107A65]" :
                "bg-[#0F2934]/10 text-[#0F2934]"
              }`}>
                {spec.icon}
              </div>
              <h3 className="font-medium text-lg text-[#0F2934] mb-2">{spec.title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed font-medium">
                {spec.desc}
              </p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
