'use client';

import Image from 'next/image';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiX, FiAward, FiBookOpen, FiBriefcase, FiUser } from 'react-icons/fi';
import { Card, CardContent } from '@/app/components/ui/card';
import { Button } from '@/app/components/ui/button';
import type { Consultant } from '@/app/lib/db/consultantsRepository';

export type { Consultant };

export default function ConsultantsClient({ consultants }: { consultants: Consultant[] }) {
  const [selectedConsultant, setSelectedConsultant] = useState<Consultant | null>(null);

  return (
    <main className="bg-background min-h-screen">
      <div className="border-b border-border/60 bg-muted/30">
        <div className="max-w-7xl mx-auto py-14 px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">Our Expert Consultants</h1>
            <p className="mt-4 text-lg text-muted-foreground max-w-3xl mx-auto">
              Meet our highly qualified professionals dedicated to helping your organization perform at its best.
            </p>
          </div>
        </div>
      </div>

      <div className="py-14">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {consultants.map((consultant) => (
              <div key={consultant.id} id={`consultant-${consultant.id}`}>
                <ConsultantCard consultant={consultant} onSelect={() => setSelectedConsultant(consultant)} />
                <div className="sr-only">
                  <h2>{consultant.name}</h2>
                  <span>{consultant.role}</span>
                  <p>{consultant.short_bio}</p>
                  {consultant.full_bio ? (
                    <>
                      <h3>Brief biodata</h3>
                      <p>{consultant.full_bio}</p>
                    </>
                  ) : null}
                  {consultant.academic_qualifications ? (
                    <>
                      <h3>Academic qualification</h3>
                      <p>{consultant.academic_qualifications}</p>
                    </>
                  ) : null}
                  {consultant.professional_certifications ? (
                    <>
                      <h3>Professional certification</h3>
                      <p>{consultant.professional_certifications}</p>
                    </>
                  ) : null}
                  {consultant.career_experiences ? (
                    <>
                      <h3>Career experiences</h3>
                      <p>{consultant.career_experiences}</p>
                    </>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {selectedConsultant && (
          <ConsultantModal consultant={selectedConsultant} onClose={() => setSelectedConsultant(null)} />
        )}
      </AnimatePresence>
    </main>
  );
}

function ConsultantCard({
  consultant,
  onSelect,
}: {
  consultant: Consultant;
  onSelect: () => void;
}) {
  return (
    <Card
      className="text-center cursor-pointer hover:shadow-md transition-all duration-300 h-full flex flex-col border-border/70"
      onClick={onSelect}
    >
      <CardContent className="p-6 flex-grow flex flex-col">
        <div className="flex-grow flex flex-col">
          <motion.div whileHover={{ y: -5 }}>
            <div className="relative w-32 h-32 mx-auto mb-6">
              <Image
                src={consultant.image_url || '/default-avatar.svg'}
                alt={consultant.name}
                fill
                className="rounded-full object-cover border-4 border-primary/20 shadow-md"
                onError={(e) => {
                  e.currentTarget.src = '/default-avatar.svg';
                }}
              />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-2">{consultant.name}</h3>
            <p className="text-primary font-semibold text-base mb-3">{consultant.role}</p>
            <p className="text-muted-foreground text-sm leading-relaxed">{consultant.short_bio}</p>
          </motion.div>
          <div className="mt-4 pt-4 border-t border-border">
            <Button variant="link" className="text-primary font-medium text-sm p-0">
              View Full Profile →
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ConsultantModal({ consultant, onClose }: { consultant: Consultant; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 bg-black/55 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}>
          <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto border shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="bg-primary text-primary-foreground p-6 lg:p-8 rounded-t-lg relative overflow-hidden">
              <div className="absolute inset-0 bg-black/10"></div>
              <div className="relative z-10">
                <div className="flex justify-between items-start">
                  <div className="flex items-center space-x-6">
                    <div className="relative w-24 h-24 flex-shrink-0">
                      <Image
                        src={consultant.image_url || '/default-avatar.svg'}
                        alt={consultant.name}
                        fill
                        className="rounded-full object-cover border-4 border-white shadow-lg"
                        onError={(e) => {
                          e.currentTarget.src = '/default-avatar.svg';
                        }}
                      />
                    </div>
                    <div>
                      <h2 className="text-3xl font-bold">{consultant.name}</h2>
                      <p className="text-primary-foreground/90 text-xl font-semibold">{consultant.role}</p>
                    </div>
                  </div>
                  <Button onClick={onClose} variant="ghost" size="icon" className="text-white hover:text-white hover:bg-white/20">
                    <FiX size={24} />
                  </Button>
                </div>
              </div>
            </div>

            <CardContent className="p-6 lg:p-8 bg-background">
              {consultant.academic_qualifications && (
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
                  <div className="mb-8">
                    <div className="flex items-center mb-4 p-3 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border-l-4 border-blue-500">
                      <div className="p-2 bg-blue-100 rounded-lg mr-4">
                        <FiBookOpen className="text-blue-600 text-xl" />
                      </div>
                      <h3 className="text-xl font-bold text-foreground">ACADEMIC QUALIFICATION</h3>
                    </div>
                    <div className="bg-white p-6 rounded-xl shadow-md border border-gray-100">
                      <p className="text-muted-foreground leading-relaxed whitespace-pre-line break-words">
                        {consultant.academic_qualifications}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {consultant.professional_certifications && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.1 }}
                >
                  <div className="mb-8">
                    <div className="flex items-center mb-4 p-3 bg-gradient-to-r from-purple-50 to-pink-50 rounded-lg border-l-4 border-purple-500">
                      <div className="p-2 bg-purple-100 rounded-lg mr-4">
                        <FiAward className="text-purple-600 text-xl" />
                      </div>
                      <h3 className="text-xl font-bold text-foreground">PROFESSIONAL CERTIFICATION</h3>
                    </div>
                    <div className="bg-white p-6 rounded-xl shadow-md border border-gray-100">
                      <p className="text-muted-foreground leading-relaxed whitespace-pre-line break-words">
                        {consultant.professional_certifications}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.2 }}>
                <div className="mb-8">
                  <div className="flex items-center mb-4 p-3 bg-gradient-to-r from-indigo-50 to-blue-50 rounded-lg border-l-4 border-indigo-500">
                    <div className="p-2 bg-indigo-100 rounded-lg mr-4">
                      <FiUser className="text-indigo-600 text-xl" />
                    </div>
                    <h3 className="text-xl font-bold text-foreground">BRIEF BIODATA</h3>
                  </div>
                  <div className="bg-white p-6 rounded-xl shadow-md border border-gray-100">
                    <p className="text-muted-foreground leading-relaxed whitespace-pre-line break-words">{consultant.full_bio}</p>
                  </div>
                </div>
              </motion.div>

              {consultant.career_experiences && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.3 }}
                >
                  <div className="mb-8">
                    <div className="flex items-center mb-4 p-3 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border-l-4 border-green-500">
                      <div className="p-2 bg-green-100 rounded-lg mr-4">
                        <FiBriefcase className="text-green-600 text-xl" />
                      </div>
                      <h3 className="text-xl font-bold text-foreground">CAREER EXPERIENCES</h3>
                    </div>
                    <div className="bg-white p-6 rounded-xl shadow-md border border-gray-100">
                      <p className="text-muted-foreground leading-relaxed whitespace-pre-line break-words">
                        {consultant.career_experiences}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>
    </div>
  );
}