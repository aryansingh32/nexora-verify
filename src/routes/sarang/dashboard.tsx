import { Fragment } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { getAdminStats } from '@/lib/admin.functions';
import { 
  Users, Award, CheckCircle2, XCircle, 
  TrendingUp, Activity, Loader2, Inbox
} from 'lucide-react';
import {
  Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { format } from 'date-fns';

export const Route = createFileRoute('/sarang/dashboard')({
  component: Dashboard,
});

function Dashboard() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => getAdminStats(),
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Failed to load dashboard data.
      </div>
    );
  }

  const statCards = [
    {
      title: 'Total Holders',
      value: stats.totalHolders,
      icon: Users,
      color: 'text-blue-600',
      bgColor: 'bg-blue-100',
    },
    {
      title: 'Total Certificates',
      value: stats.totalCertificates,
      icon: Award,
      color: 'text-indigo-600',
      bgColor: 'bg-indigo-100',
    },
    {
      title: 'Active Certificates',
      value: stats.activeCertificates,
      icon: CheckCircle2,
      color: 'text-green-600',
      bgColor: 'bg-green-100',
    },
    {
      title: 'Revoked',
      value: stats.revokedCertificates,
      icon: XCircle,
      color: 'text-orange-600',
      bgColor: 'bg-orange-100',
    },
    {
      title: 'Enquiries',
      value: stats.totalEnquiries,
      icon: Inbox,
      color: 'text-sky-600',
      bgColor: 'bg-sky-100',
      href: '/sarang/enquiries',
    },
  ];

  return (
    <div className="min-w-0 w-full space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">Dashboard</h1>
        <p className="text-sm sm:text-base text-gray-500">
          Overview of your verification platform.
        </p>
      </div>

      {/* Stats Row */}
      <div className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
        {statCards.map((card) => {
          const cardEl = (
            <Card className={card.href ? "min-w-0 transition-shadow hover:shadow-md" : "min-w-0"}>
              <CardContent className="p-4 sm:p-6 flex items-center gap-3.5 sm:gap-4">
                <div className={`shrink-0 p-2.5 sm:p-3 rounded-full ${card.bgColor}`}>
                  <card.icon className={`h-5 w-5 sm:h-6 sm:w-6 ${card.color}`} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-500 truncate">{card.title}</p>
                  <h3 className="text-2xl font-bold text-gray-900">{card.value}</h3>
                </div>
              </CardContent>
            </Card>
          );
          return card.href ? (
            <Link
              key={card.title}
              to={card.href}
              className="block min-w-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {cardEl}
            </Link>
          ) : (
            <Fragment key={card.title}>{cardEl}</Fragment>
          );
        })}
      </div>

      {/* Charts & Tables Area */}
      <div className="grid gap-6 sm:gap-8 grid-cols-1 lg:grid-cols-3">
        {/* Verification Trend Chart */}
        <Card className="lg:col-span-2 min-w-0 overflow-hidden">
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="text-lg font-semibold flex items-center">
              <TrendingUp className="mr-2 h-5 w-5 text-gray-500 shrink-0" aria-hidden="true" />
              Verification Trend
            </CardTitle>
            <CardDescription>Number of verifications over time</CardDescription>
          </CardHeader>
          <CardContent className="px-3 pb-4 pt-0 sm:px-6 sm:pb-6 min-w-0">
            <div className="h-[240px] sm:h-[300px] w-full min-w-0 overflow-hidden">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart data={stats.trend} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorVerifications" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: '#6b7280' }}
                    dy={10}
                    minTickGap={20}
                  />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} />
                  <Tooltip
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="checks"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorVerifications)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Recent Verifications */}
        <Card className="min-w-0 overflow-hidden">
          <CardHeader className="p-4 sm:p-6">
            <CardTitle className="text-lg font-semibold flex items-center">
              <Activity className="mr-2 h-5 w-5 text-gray-500 shrink-0" aria-hidden="true" />
              Recent Verifications
            </CardTitle>
          </CardHeader>
          <CardContent className="px-0 pb-2 sm:pb-6">
            {/* Mobile compact list */}
            <div className="md:hidden divide-y divide-gray-100 border-t border-gray-100">
              {stats.recentVerifications.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-gray-500">
                  No verifications yet
                </div>
              ) : (
                stats.recentVerifications.slice(0, 8).map((log) => (
                  <div key={log.id} className="px-4 py-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-medium text-gray-900 truncate min-w-0">
                        {log.certificate_number ?? '—'}
                      </span>
                      <div className="shrink-0">
                        <StatusBadge status={log.result} />
                      </div>
                    </div>
                    <p className="text-xs text-gray-500">
                      {format(new Date(log.verified_at), 'MMM d, h:mm a')}
                    </p>
                  </div>
                ))
              )}
            </div>

            {/* Desktop table */}
            <div
              className="hidden md:block overflow-x-auto"
              tabIndex={0}
              role="region"
              aria-label="Recent verifications"
            >
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-gray-500 bg-gray-50 uppercase border-y">
                  <tr>
                    <th className="px-4 py-3 font-medium">Certificate #</th>
                    <th className="px-4 py-3 font-medium">Result</th>
                    <th className="px-4 py-3 font-medium">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {stats.recentVerifications.slice(0, 8).map((log) => (
                    <tr key={log.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900 truncate max-w-[120px]">
                        {log.certificate_number ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={log.result} />
                      </td>
                      <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                        {format(new Date(log.verified_at), 'MMM d, h:mm a')}
                      </td>
                    </tr>
                  ))}
                  {stats.recentVerifications.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-gray-500">
                        No verifications yet
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Certificates */}
      <Card className="min-w-0 overflow-hidden">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-lg font-semibold">Recent Certificates</CardTitle>
          <CardDescription>Latest certificates issued on the platform</CardDescription>
        </CardHeader>
        <CardContent className="px-0 pb-2 sm:pb-6">
          {/* Mobile compact list */}
          <div className="md:hidden divide-y divide-gray-100 border-t border-gray-100">
            {stats.recentCertificates.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-gray-500">
                No certificates issued yet
              </div>
            ) : (
              stats.recentCertificates.slice(0, 6).map((cert) => (
                <div key={cert.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-xs text-gray-500 break-all">
                        {cert.certificate_number}
                      </p>
                      <p className="font-medium text-sm text-gray-900 break-words mt-0.5">
                        {cert.title}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <StatusBadge status={cert.status} />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-gray-500">
                    <span className="truncate">
                      Holder: <span className="font-medium text-gray-700">{cert.holders?.name ?? '—'}</span>
                    </span>
                    <span className="whitespace-nowrap">
                      {format(new Date(cert.issued_at), 'MMM d, yyyy')}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop table */}
          <div
            className="hidden md:block overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="Recent certificates"
          >
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-gray-500 bg-gray-50 uppercase border-y">
                <tr>
                  <th className="px-6 py-3 font-medium">Certificate ID</th>
                  <th className="px-6 py-3 font-medium">Holder</th>
                  <th className="px-6 py-3 font-medium">Title</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium">Issued Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {stats.recentCertificates.slice(0, 6).map((cert) => (
                  <tr key={cert.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 font-mono text-xs text-gray-500">
                      {cert.certificate_number}
                    </td>
                    <td className="px-6 py-4 font-medium text-gray-900">
                      {cert.holders?.name ?? '—'}
                    </td>
                    <td className="px-6 py-4 text-gray-500">
                      {cert.title}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={cert.status} />
                    </td>
                    <td className="px-6 py-4 text-gray-500">
                      {format(new Date(cert.issued_at), 'MMM d, yyyy')}
                    </td>
                  </tr>
                ))}
                {stats.recentCertificates.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                      No certificates issued yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
