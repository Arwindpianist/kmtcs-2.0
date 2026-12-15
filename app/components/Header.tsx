'use client'

import { SessionProvider, useSession } from 'next-auth/react'
import { useState, type ComponentType, type SVGProps } from 'react'
import { Dialog } from '@headlessui/react'
import { Bars3Icon, XMarkIcon } from '@heroicons/react/20/solid'
import {
  ChartPieIcon,
  UserGroupIcon,
  AcademicCapIcon,
  CogIcon,
  LightBulbIcon,
} from '@heroicons/react/24/outline'
import Link from 'next/link'
import Image from 'next/image'
import { signOut } from 'next-auth/react'
import { Button } from '@/app/components/ui/button'
import { Menu, MenuItem } from '@/app/components/ui/navbar-menu'

const aboutOptions = [
  {
    name: 'About Us',
    href: '/about',
    icon: ChartPieIcon,
    description: 'Learn about our mission, vision, and company values',
  },
  {
    name: 'Our Consultants',
    href: '/consultants',
    icon: UserGroupIcon,
    description: 'Meet our team of expert professionals and consultants',
  },
]

const services = [
  {
    name: 'Technical Trainings',
    href: '/services/technical-trainings',
    icon: CogIcon,
    description: 'Specialized technical skills and industry training programs',
  },
  {
    name: 'Non-Technical Trainings',
    href: '/services/non-technical-trainings',
    icon: LightBulbIcon,
    description: 'Soft skills, leadership, and professional development courses',
  },
  {
    name: 'Consulting',
    href: '/services/consulting',
    icon: AcademicCapIcon,
    description: 'Expert consulting services for your business needs',
  },
]

function NavMegaItem({
  item,
}: {
  item: {
    name: string
    href: string
    description: string
    icon: ComponentType<SVGProps<SVGSVGElement>>
  }
}) {
  return (
    <Link
      href={item.href}
      className="group relative flex items-center gap-x-4 rounded-xl p-3 text-sm leading-6 transition-colors duration-200 hover:bg-blue-50/80"
    >
      <div className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-slate-50 transition-colors duration-200 group-hover:bg-blue-100">
        <item.icon
          className="h-5 w-5 text-slate-600 transition-colors duration-200 group-hover:text-blue-700"
          aria-hidden="true"
        />
      </div>
      <div className="flex-auto">
        <div className="block font-semibold text-slate-900 transition-colors duration-200 group-hover:text-blue-700">
          {item.name}
          <span className="absolute inset-0" />
        </div>
        <p className="mt-0.5 text-xs leading-5 text-slate-500">{item.description}</p>
      </div>
    </Link>
  )
}

function HeaderContent() {
  const { data: session } = useSession()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [active, setActive] = useState<string | null>(null)

  return (
    <header className="fixed top-0 z-40 w-full border-b border-theme bg-card/80 backdrop-blur-xl backdrop-filter">
      <nav className="mx-auto flex max-w-7xl items-center justify-between p-3 lg:px-8 lg:py-3.5" aria-label="Global">
        <div className="flex lg:flex-1">
          <Link href="/" className="-m-1.5 rounded-lg p-1.5 transition-opacity hover:opacity-80">
            <span className="sr-only">KMTCS</span>
            <Image
              className="h-11 w-auto lg:h-14"
              src="/KMTCS-NEW-LOGO.svg"
              alt="KMTCS Logo"
              width={64}
              height={64}
              priority
            />
          </Link>
        </div>

        <div className="flex lg:hidden">
          <button
            type="button"
            className="-m-2.5 inline-flex items-center justify-center rounded-xl p-2.5 text-gray-700 transition-colors hover:bg-slate-100"
            onClick={() => setMobileMenuOpen(true)}
          >
            <span className="sr-only">Open main menu</span>
            <Bars3Icon className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>

        <div className="hidden lg:flex lg:items-center">
          <Menu setActive={setActive}>
            <Link
              href="/"
              className="rounded-lg px-2 py-1 text-sm font-semibold leading-6 text-primary transition-colors duration-200 hover:bg-blue-50 hover:text-blue-700"
            >
              Home
            </Link>

            <MenuItem setActive={setActive} active={active} item="About">
              <div className="flex w-80 flex-col gap-0.5">
                {aboutOptions.map((item) => (
                  <NavMegaItem key={item.name} item={item} />
                ))}
              </div>
            </MenuItem>

            <MenuItem setActive={setActive} active={active} item="Services">
              <div className="flex w-80 flex-col gap-0.5">
                {services.map((item) => (
                  <NavMegaItem key={item.name} item={item} />
                ))}
              </div>
            </MenuItem>

            <Link
              href="/calendar"
              className="rounded-lg px-2 py-1 text-sm font-semibold leading-6 text-primary transition-colors duration-200 hover:bg-blue-50 hover:text-blue-700"
            >
              Calendar
            </Link>
            <Link
              href="/contact"
              className="rounded-lg px-2 py-1 text-sm font-semibold leading-6 text-primary transition-colors duration-200 hover:bg-blue-50 hover:text-blue-700"
            >
              Contact
            </Link>
          </Menu>
        </div>

        <div className="hidden lg:flex lg:flex-1 lg:justify-end">
          {session && (
            <div className="flex items-center gap-x-4">
              <span className="text-sm font-semibold text-primary">
                Welcome, {session.user.name || session.user.email}
              </span>
              <Button onClick={() => signOut()} variant="default" size="sm">
                Sign Out
              </Button>
            </div>
          )}
        </div>
      </nav>

      <Dialog as="div" className="lg:hidden" open={mobileMenuOpen} onClose={setMobileMenuOpen}>
        <div className="fixed inset-0 z-50" />
        <Dialog.Panel className="fixed inset-y-0 right-0 z-50 w-full overflow-y-auto bg-white px-6 py-6 sm:max-w-sm sm:ring-1 sm:ring-gray-900/10">
          <div className="flex items-center justify-between">
            <Link href="/" className="-m-1.5 p-1.5">
              <span className="sr-only">KMTCS</span>
              <Image
                className="h-8 w-auto"
                src="/KMTCS-NEW-LOGO.svg"
                alt="KMTCS Logo"
                width={32}
                height={32}
                priority
              />
            </Link>
            <button
              type="button"
              className="-m-2.5 rounded-md p-2.5 text-gray-700"
              onClick={() => setMobileMenuOpen(false)}
            >
              <span className="sr-only">Close menu</span>
              <XMarkIcon className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-6 flow-root">
            <div className="-my-6 divide-y divide-gray-500/10">
              <div className="space-y-2 py-6">
                <Link
                  href="/"
                  className="-mx-3 block rounded-lg px-3 py-2 text-base font-semibold leading-7 text-gray-900 transition-colors duration-200 hover:bg-gray-50"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Home
                </Link>
                <div className="px-3 py-2">
                  <h3 className="mb-2 text-sm font-semibold text-gray-900">About</h3>
                  <div className="space-y-1">
                    {aboutOptions.map((item) => (
                      <Link
                        key={item.name}
                        href={item.href}
                        className="flex items-center gap-x-3 rounded-lg px-3 py-2 text-base font-semibold leading-7 text-gray-900 transition-colors duration-200 hover:bg-gray-50"
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        <item.icon className="h-5 w-5 text-gray-600" />
                        {item.name}
                      </Link>
                    ))}
                  </div>
                </div>
                <Link
                  href="/calendar"
                  className="-mx-3 block rounded-lg px-3 py-2 text-base font-semibold leading-7 text-gray-900 transition-colors duration-200 hover:bg-gray-50"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Calendar
                </Link>
                <Link
                  href="/contact"
                  className="-mx-3 block rounded-lg px-3 py-2 text-base font-semibold leading-7 text-gray-900 transition-colors duration-200 hover:bg-gray-50"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Contact
                </Link>
              </div>
              <div className="py-6">
                <h3 className="mb-4 text-sm font-semibold text-gray-900">Services</h3>
                {services.map((item) => (
                  <Link
                    key={item.name}
                    href={item.href}
                    className="flex items-center gap-x-3 rounded-lg px-3 py-2 text-base font-semibold leading-7 text-gray-900 transition-colors duration-200 hover:bg-gray-50"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <item.icon className="h-5 w-5 text-gray-600" />
                    {item.name}
                  </Link>
                ))}
                {session && (
                  <div className="mt-6 space-y-4">
                    <p className="text-sm text-gray-600">
                      Welcome, {session.user.name || session.user.email}
                    </p>
                    <Button
                      onClick={() => {
                        signOut()
                        setMobileMenuOpen(false)
                      }}
                      variant="default"
                      className="w-full"
                    >
                      Sign Out
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </Dialog.Panel>
      </Dialog>
    </header>
  )
}

export default function Header() {
  return (
    <SessionProvider>
      <HeaderContent />
    </SessionProvider>
  )
}
