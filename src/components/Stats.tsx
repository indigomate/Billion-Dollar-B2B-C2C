import { motion } from "motion/react";
import { AreaChart, Area, ResponsiveContainer, Tooltip, YAxis, XAxis } from "recharts";

const chartData = [
  { month: "Jan", rate: 15 },
  { month: "Feb", rate: 22 },
  { month: "Mar", rate: 35 },
  { month: "Apr", rate: 48 },
  { month: "May", rate: 65 },
  { month: "Jun", rate: 82 },
];

export function Stats() {
  return (
    <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 bg-white shrink-0">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-10">
          
          <motion.div 
            initial={{ opacity: 0, scale: 0.98 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="flex flex-col sm:flex-row flex-1 bg-gray-50 rounded-2xl border border-gray-100 overflow-hidden group hover:shadow-[0_20px_50px_rgba(0,0,0,0.04)] transition-all duration-500"
          >
            <div className="bg-white px-10 py-10 sm:py-12 border-b sm:border-b-0 sm:border-r border-gray-100 w-full sm:w-1/3 md:w-auto text-center flex flex-col justify-center items-center">
              <span className="text-6xl md:text-[64px] font-semibold leading-none text-[#0F2934] block mb-3 font-display">140+</span>
              <span className="text-xs uppercase font-medium text-[#107A65] tracking-[0.2em] block bg-[#107A65]/10 px-4 py-1.5 rounded-full">Intakes Live</span>
            </div>
            <div className="px-8 py-10 md:px-12 flex flex-col justify-center flex-1 text-center sm:text-left">
              <h3 className="text-sm md:text-base font-medium text-[#0F2934]  mb-4">
                Real-Time Global Monitoring
              </h3>
              <p className="text-base text-[#0F2934]/60 leading-relaxed max-w-sm mx-auto sm:mx-0 font-medium">
                We actively parse unlisted roles and programmatic recruitment streams across 40+ Tier-1 economies.
              </p>
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, scale: 0.98 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="flex-1 bg-white rounded-2xl p-8 md:p-10 border border-gray-100 shadow-sm flex flex-col hover:shadow-[0_20px_50px_rgba(0,0,0,0.04)] transition-all duration-500"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 gap-4">
              <h4 className="text-sm md:text-base font-medium text-[#0F2934]  leading-tight">Placement <br className="hidden md:block" /> Velocity</h4>
              <div className="text-right">
                <span className="text-sm font-medium text-gray-600 bg-gray-100/10 px-4 py-1.5 rounded-full">+84% Success</span>
                <p className="text-xs text-gray-400 mt-2 font-medium ">vs Industry Average</p>
              </div>
            </div>
            
            <div className="h-32 md:h-44 w-full mt-auto">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={120}>
                <AreaChart data={chartData} margin={{ top: 5, right: 0, left: -25, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorRate" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#107A65" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#107A65" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#9CA3AF', fontWeight: 500 }} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#9CA3AF', fontWeight: 500 }} dx={-10} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: '1px solid #E5E7EB', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', fontSize: '12px', fontWeight: 600, color: '#0F2934' }}
                    itemStyle={{ color: '#107A65' }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="rate" 
                    stroke="#107A65" 
                    strokeWidth={3}
                    fillOpacity={1} 
                    fill="url(#colorRate)" 
                    activeDot={{ r: 6, fill: '#107A65', stroke: '#fff', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
          </div>
        </motion.div>

        </div>
      </div>
    </section>
  );
}
