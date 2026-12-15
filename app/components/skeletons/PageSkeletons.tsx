import { Skeleton } from '@/app/components/ui/skeleton';

export function PublicListingPageSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-gradient-to-r from-slate-200 to-slate-300 px-4 py-16">
        <div className="mx-auto max-w-7xl text-center">
          <Skeleton className="mx-auto mb-4 h-10 w-80 max-w-full" />
          <Skeleton className="mx-auto mb-2 h-5 w-[32rem] max-w-full" />
          <Skeleton className="mx-auto h-5 w-72 max-w-full" />
        </div>
      </div>

      <div className="border-b bg-white py-8">
        <div className="mx-auto max-w-7xl px-4">
          <Skeleton className="mx-auto h-12 w-full max-w-md rounded-xl" />
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-16">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <Skeleton className="h-6 w-28 rounded-full" />
                <Skeleton className="h-6 w-20" />
              </div>
              <Skeleton className="mb-3 h-6 w-11/12" />
              <Skeleton className="mb-2 h-4 w-full" />
              <Skeleton className="mb-2 h-4 w-5/6" />
              <Skeleton className="mb-6 h-4 w-2/3" />
              <Skeleton className="h-5 w-28" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminTablePageSkeleton() {
  return (
    <div className="w-full min-w-0">
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-5 w-96 max-w-full" />
        </div>
        <Skeleton className="h-11 w-40 rounded-lg" />
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b bg-gray-50 p-4">
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
        <div className="space-y-4 p-4">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="grid grid-cols-12 items-center gap-4">
              <Skeleton className="col-span-5 h-5" />
              <Skeleton className="col-span-2 h-5" />
              <Skeleton className="col-span-2 h-5" />
              <Skeleton className="col-span-1 h-6 rounded-full" />
              <Skeleton className="col-span-2 h-8 rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminDashboardSkeleton() {
  return (
    <div className="w-full min-w-0">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-5 w-80 max-w-full" />
        </div>
        <Skeleton className="h-10 w-28 rounded-lg" />
      </div>

      <div className="mb-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <Skeleton className="h-12 w-12 rounded-xl" />
              <Skeleton className="h-8 w-14" />
            </div>
            <Skeleton className="mb-2 h-6 w-40" />
            <Skeleton className="h-4 w-28" />
          </div>
        ))}
      </div>

      <Skeleton className="mb-8 h-56 w-full rounded-xl" />
      <Skeleton className="h-56 w-full rounded-xl" />
    </div>
  );
}

export function AdminAuthSkeleton() {
  return (
    <div className="min-h-screen bg-[#F2F2F7] lg:bg-gray-50">
      {/* Desktop sidebar skeleton */}
      <aside className="fixed inset-y-0 left-0 z-50 hidden w-56 flex-col border-r border-gray-200 bg-white lg:flex">
        <div className="flex items-center gap-2 border-b border-gray-200 px-3 py-3">
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-4 w-12" />
        </div>
        <div className="space-y-2 p-3">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-9 w-full rounded-lg" />
          ))}
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-col lg:pl-56">
        {/* Mobile sticky header skeleton */}
        <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-black/[0.06] bg-white/80 px-2 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur-xl lg:hidden">
          <Skeleton className="h-5 w-28 flex-1" />
          <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
        </header>

        <div className="px-3 py-3 lg:p-5">
          <Skeleton className="mb-3 h-8 w-48 max-lg:h-9" />
          <Skeleton className="mb-6 h-4 w-3/4 max-w-md" />
          <div className="overflow-hidden rounded-2xl border border-black/[0.04] bg-white max-lg:shadow-none lg:rounded-xl lg:border-gray-200 lg:shadow-sm">
            <div className="border-b border-black/[0.06] p-4">
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
            <div className="space-y-0 divide-y divide-black/[0.06] p-0 max-lg:block lg:hidden">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="flex items-center gap-3 px-4 py-3.5">
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                  <Skeleton className="h-8 w-16 rounded-lg" />
                </div>
              ))}
            </div>
            <div className="hidden space-y-4 p-4 lg:block">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="grid grid-cols-12 items-center gap-4">
                  <Skeleton className="col-span-4 h-5" />
                  <Skeleton className="col-span-3 h-5" />
                  <Skeleton className="col-span-2 h-5" />
                  <Skeleton className="col-span-1 h-6 rounded-full" />
                  <Skeleton className="col-span-2 h-8 rounded-lg" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PaymentVerificationSkeleton() {
  return (
    <div className="mx-auto max-w-2xl rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
      <div className="mb-6 flex justify-center">
        <Skeleton className="h-16 w-16 rounded-full" />
      </div>
      <Skeleton className="mx-auto mb-3 h-8 w-64 max-w-full" />
      <Skeleton className="mx-auto mb-2 h-5 w-80 max-w-full" />
      <Skeleton className="mx-auto mb-8 h-5 w-72 max-w-full" />
      <div className="space-y-3 rounded-lg bg-gray-50 p-4">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-5 w-56" />
      </div>
      <Skeleton className="mx-auto mt-8 h-11 w-52 rounded-md" />
    </div>
  );
}
