import { motion } from "motion/react";

export function Steps() {
  const steps = [
    {
      num: "01",
      title: "State Your Target",
      desc: "Define your dream role, desired geolocation, and your current background context constraints."
    },
    {
      num: "02",
      title: "Match with Insiders",
      desc: "Our engine pairs your criteria with active working professionals who successfully ran the exact route."
    },
    {
      num: "03",
      title: "Run Simulations",
      desc: "Clone their structural application assets and book direct video mock sessions to tune your narrative."
    }
  ];

  return (
    <section id="explore" className="bg-[#0F2934] text-white py-20 md:py-32 px-4 sm:px-6 lg:px-8 flex flex-col justify-center shrink-0">
      <div className="max-w-7xl mx-auto w-full">
        <div className="mb-16 text-center md:text-left">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <h2 className="text-3xl md:text-5xl font-extrabold mb-6 tracking-tight max-w-4xl font-display text-white">
              Maximize your placement odds <br className="hidden md:block" /> with an optimized blueprint.
            </h2>
            <p className="text-lg md:text-xl text-white/50 max-w-2xl font-medium leading-relaxed">
              A methodical structured approach isolating exactly <br className="hidden sm:block" /> what elite hiring teams index for.
            </p>
          </motion.div>
        </div>

        <motion.div 
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={{
            hidden: { opacity: 0 },
            visible: {
              opacity: 1,
              transition: {
                staggerChildren: 0.15
              }
            }
          }}
          className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-10 relative"
        >
          {steps.map((step, idx) => (
            <motion.div 
              key={idx} 
              variants={{
                hidden: { opacity: 0, y: 20 },
                visible: { opacity: 1, y: 0, transition: { duration: 0.6 } }
              }}
              className="flex flex-col gap-6 p-8 rounded-xl bg-white/5 border border-white/10 hover:bg-white/[0.08] hover:border-white/20 transition-all duration-300 group"
            >
              <span className="text-gray-600 font-semibold text-4xl leading-none opacity-40 group-hover:opacity-100 transition-opacity font-display">{step.num}</span>
              <div>
                <h3 className="text-xl font-medium text-gray-100 mb-3 tracking-tight font-display">{step.title}</h3>
                <p className="text-base text-white/40 leading-relaxed font-medium group-hover:text-white/60 transition-colors">
                  {step.desc}
                </p>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
