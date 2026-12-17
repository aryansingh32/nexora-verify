import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Edit, GraduationCap, IndianRupee, Plus, QrCode, Trash2 } from "lucide-react";
import { QrUploadField } from "@/components/admin/QrUploadField";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  bulkSetCourseAutoPayment,
  deleteProgramBranch,
  deleteProgramCourse,
  getAdminGlobalPaymentSettings,
  getAdminProgramCatalog,
  toggleBranchAutoPayment,
  upsertGlobalPaymentSettings,
  upsertProgramBranch,
  upsertProgramCourse,
  type ProgramBranch,
  type ProgramCourse,
} from "@/lib/startup-catalog.functions";

interface CourseEditorState {
  id?: string;
  name: string;
  sortOrder: string;
  isActive: boolean;
}

interface BranchEditorState {
  id?: string;
  courseId: string;
  name: string;
  feeAmount: string;
  upiId: string;
  customQrUrl: string;
  paymentNote: string;
  autoPaymentEnabled: boolean;
  sortOrder: string;
  isActive: boolean;
}

export function StartupCatalogManager() {
  const queryClient = useQueryClient();
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [courseModal, setCourseModal] = useState<CourseEditorState | null>(null);
  const [branchModal, setBranchModal] = useState<BranchEditorState | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-program-catalog"],
    queryFn: () => getAdminProgramCatalog(),
  });

  const { data: globalData } = useQuery({
    queryKey: ["admin-global-payment"],
    queryFn: () => getAdminGlobalPaymentSettings(),
  });

  const [globalFee, setGlobalFee] = useState("");
  const [globalUpi, setGlobalUpi] = useState("");
  const [globalQr, setGlobalQr] = useState("");
  const [globalNote, setGlobalNote] = useState("");

  useEffect(() => {
    if (!globalData) return;
    setGlobalFee(globalData.defaultFeeAmount != null ? String(globalData.defaultFeeAmount) : "");
    setGlobalUpi(globalData.upiId ?? "");
    setGlobalQr(globalData.customQrUrl ?? "");
    setGlobalNote(globalData.paymentNote ?? "");
  }, [globalData]);

  const saveGlobalMut = useMutation({
    mutationFn: () => {
      const feeNum = globalFee.trim() ? Number(globalFee) : null;
      if (feeNum != null && (Number.isNaN(feeNum) || feeNum < 0)) {
        throw new Error("Enter a valid global default INR fee.");
      }
      return upsertGlobalPaymentSettings({
        data: {
          defaultFeeAmount: feeNum,
          upiId: globalUpi.trim(),
          customQrUrl: globalQr.trim(),
          paymentNote: globalNote.trim(),
        },
      });
    },
    onSuccess: () => {
      toast.success("Global payment QR & fee saved");
      queryClient.invalidateQueries({ queryKey: ["admin-global-payment"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const courses = data?.courses ?? [];

  useEffect(() => {
    if (courses.length > 0 && (!selectedCourseId || !courses.some((c) => c.id === selectedCourseId))) {
      setSelectedCourseId(courses[0]!.id);
    }
  }, [courses, selectedCourseId]);

  const activeCourse = courses.find((c) => c.id === selectedCourseId) ?? courses[0] ?? null;

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-program-catalog"] });
    queryClient.invalidateQueries({ queryKey: ["public-program-catalog"] });
  };

  const saveCourseMut = useMutation({
    mutationFn: (st: CourseEditorState) =>
      upsertProgramCourse({
        data: {
          ...(st.id ? { id: st.id } : {}),
          name: st.name.trim(),
          sortOrder: Number.parseInt(st.sortOrder, 10) || 10,
          isActive: st.isActive,
        },
      }),
    onSuccess: (res) => {
      toast.success("Course saved");
      setCourseModal(null);
      if (res.course?.id) setSelectedCourseId(res.course.id);
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const delCourseMut = useMutation({
    mutationFn: (id: string) => deleteProgramCourse({ data: { id } }),
    onSuccess: () => {
      toast.success("Course deleted");
      setCourseModal(null);
      setSelectedCourseId(null);
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const saveBranchMut = useMutation({
    mutationFn: (st: BranchEditorState) => {
      const feeNum = st.feeAmount.trim() ? Number(st.feeAmount) : null;
      if (feeNum != null && (Number.isNaN(feeNum) || feeNum < 0)) {
        throw new Error("Enter a valid INR fee amount.");
      }
      return upsertProgramBranch({
        data: {
          ...(st.id ? { id: st.id } : {}),
          courseId: st.courseId,
          name: st.name.trim(),
          feeAmount: feeNum,
          upiId: st.upiId.trim(),
          customQrUrl: st.customQrUrl.trim(),
          paymentNote: st.paymentNote.trim(),
          autoPaymentEnabled: st.autoPaymentEnabled,
          sortOrder: Number.parseInt(st.sortOrder, 10) || 10,
          isActive: st.isActive,
        },
      });
    },
    onSuccess: () => {
      toast.success("Branch & fee saved");
      setBranchModal(null);
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const delBranchMut = useMutation({
    mutationFn: (id: string) => deleteProgramBranch({ data: { id } }),
    onSuccess: () => {
      toast.success("Branch deleted");
      setBranchModal(null);
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleBranchAutoMut = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      toggleBranchAutoPayment({ data: { id, enabled } }),
    onSuccess: (res) => {
      toast.success(
        res.branch.auto_payment_enabled
          ? `Auto Payment enabled for ${res.branch.name}`
          : `Auto Payment disabled for ${res.branch.name}`,
      );
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const bulkAutoPayMut = useMutation({
    mutationFn: ({ courseId, enabled }: { courseId: string; enabled: boolean }) =>
      bulkSetCourseAutoPayment({ data: { courseId, enabled } }),
    onSuccess: (res) => {
      toast.success(
        res.enabled
          ? "Auto Payment enabled for all branches in this course"
          : "Auto Payment disabled for all branches in this course",
      );
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function openNewBranch(course: ProgramCourse) {
    setBranchModal({
      courseId: course.id,
      name: "",
      feeAmount: "",
      upiId: "",
      customQrUrl: "",
      paymentNote: `${course.name} Startup Program`,
      autoPaymentEnabled: false,
      sortOrder: String(course.branches.length + 1),
      isActive: true,
    });
  }

  function openEditBranch(b: ProgramBranch) {
    setBranchModal({
      id: b.id,
      courseId: b.course_id,
      name: b.name,
      feeAmount: b.fee_amount != null ? String(b.fee_amount) : "",
      upiId: b.upi_id ?? "",
      customQrUrl: b.custom_qr_url ?? "",
      paymentNote: b.payment_note ?? "",
      autoPaymentEnabled: Boolean(b.auto_payment_enabled),
      sortOrder: String(b.sort_order),
      isActive: b.is_active,
    });
  }

  return (
    <div className="min-w-0 space-y-5">
      {data && !data.schemaReady && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>Database migration required:</strong> Run{" "}
          <code className="break-all font-mono text-xs sm:text-sm">
            supabase/migrations/20261218004500_startup_courses_branches.sql
          </code>{" "}
          in your Supabase SQL Editor to manage courses, branch-specific fees, and global QR settings.
        </div>
      )}

      {/* Global Payment Fallback Settings */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveGlobalMut.mutate();
        }}
        className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900">
              Global Payment Default (QR &amp; UPI)
            </h2>
            <p className="text-xs text-slate-500">
              Shared fallback QR &amp; fee available whenever you qualify an enquiry in the Enquiries panel.
            </p>
          </div>
          <Button
            type="submit"
            size="sm"
            disabled={saveGlobalMut.isPending}
            className="min-h-[44px] w-full shrink-0 sm:min-h-0 sm:w-auto"
          >
            {saveGlobalMut.isPending ? "Saving..." : "Save Global Settings"}
          </Button>
        </div>

        <div className="grid min-w-0 gap-3.5 sm:grid-cols-3">
          <div className="min-w-0 space-y-1">
            <Label htmlFor="global-fee">Default Fee (INR)</Label>
            <Input
              id="global-fee"
              type="number"
              min="0"
              step="1"
              value={globalFee}
              onChange={(e) => setGlobalFee(e.target.value)}
              placeholder="e.g. 300"
              className="h-11 font-mono sm:h-9"
            />
          </div>
          <div className="min-w-0 space-y-1">
            <Label htmlFor="global-upi">Global UPI ID</Label>
            <Input
              id="global-upi"
              value={globalUpi}
              onChange={(e) => setGlobalUpi(e.target.value)}
              placeholder="nexora@okicici"
              className="h-11 font-mono sm:h-9"
            />
          </div>
          <div className="min-w-0 space-y-1">
            <Label htmlFor="global-note">Global Payment Note</Label>
            <Input
              id="global-note"
              value={globalNote}
              onChange={(e) => setGlobalNote(e.target.value)}
              placeholder="Nexora Program Fee"
              className="h-11 sm:h-9"
            />
          </div>
          <div className="min-w-0 sm:col-span-3">
            <QrUploadField
              idPrefix="global-qr"
              customQrUrl={globalQr}
              onCustomQrChange={setGlobalQr}
              upiId={globalUpi}
              amount={globalFee ? Number(globalFee) : null}
              note={globalNote}
            />
          </div>
        </div>
      </form>

      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Left: Courses list */}
        <div className="min-w-0 rounded-lg border border-slate-200 bg-white shadow-sm lg:col-span-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2 font-semibold text-slate-900">
              <GraduationCap className="h-4 w-4 shrink-0 text-primary" />
              <span className="truncate">Courses ({courses.length})</span>
            </div>
            <Button
              size="sm"
              className="min-h-[40px] shrink-0 sm:min-h-0"
              onClick={() =>
                setCourseModal({
                  name: "",
                  sortOrder: String(courses.length + 1),
                  isActive: true,
                })
              }
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              Add Course
            </Button>
          </div>

          {isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-11 w-full" />
              ))}
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {courses.map((course) => {
                const selected = activeCourse?.id === course.id;
                return (
                  <li key={course.id}>
                    <div
                      className={`flex items-center justify-between gap-2 px-3 py-2 text-sm transition-colors sm:px-4 sm:py-2.5 ${
                        selected ? "bg-primary/5 font-semibold text-slate-900" : "hover:bg-slate-50"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedCourseId(course.id)}
                        className="flex min-h-[44px] min-w-0 flex-1 items-center justify-between gap-2 rounded-md px-1 text-left sm:min-h-[36px]"
                      >
                        <span className="min-w-0 break-words">
                          {course.name}
                          {!course.is_active && (
                            <span className="ml-2 text-xs font-normal text-slate-400">(Hidden)</span>
                          )}
                        </span>
                        <span className="shrink-0 font-mono text-xs text-slate-500">
                          {course.branches.length} branches
                        </span>
                      </button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Edit course ${course.name}`}
                        onClick={() =>
                          setCourseModal({
                            id: course.id,
                            name: course.name,
                            sortOrder: String(course.sort_order),
                            isActive: course.is_active,
                          })
                        }
                        className="h-10 w-10 shrink-0 text-slate-500 sm:h-8 sm:w-8"
                      >
                        <Edit className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Right: Branches & Fees for selected course */}
        <div className="min-w-0 rounded-lg border border-slate-200 bg-white shadow-sm lg:col-span-8">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3.5">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 break-words">
                {activeCourse ? `${activeCourse.name} Branches & Fee Schedule` : "Branches"}
              </h2>
              <p className="text-xs text-slate-500">
                Set individual branch fees, Auto Payment mode (shows payment right after enquiry), and optional branch UPI QR overrides.
              </p>
            </div>
            {activeCourse && Boolean(data?.schemaReady) && (
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <div className="grid grid-cols-2 gap-2 sm:flex">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={bulkAutoPayMut.isPending}
                    onClick={() =>
                      bulkAutoPayMut.mutate({ courseId: activeCourse.id, enabled: true })
                    }
                    className="min-h-[40px] px-2.5 text-xs sm:min-h-0"
                  >
                    Auto Pay: All ON
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={bulkAutoPayMut.isPending}
                    onClick={() =>
                      bulkAutoPayMut.mutate({ courseId: activeCourse.id, enabled: false })
                    }
                    className="min-h-[40px] px-2.5 text-xs sm:min-h-0"
                  >
                    Auto Pay: All OFF
                  </Button>
                </div>
                <Button
                  size="sm"
                  onClick={() => openNewBranch(activeCourse)}
                  className="min-h-[44px] w-full shrink-0 sm:min-h-0 sm:w-auto"
                >
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Add Branch
                </Button>
              </div>
            )}
          </div>

          {/* Mobile Branch Cards */}
          <div className="divide-y divide-slate-200 md:hidden">
            {!activeCourse || activeCourse.branches.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-slate-500">
                No branches configured for this course yet.
              </div>
            ) : (
              activeCourse.branches.map((b) => (
                <div
                  key={b.id}
                  onClick={() => openEditBranch(b)}
                  className="cursor-pointer space-y-2.5 p-4 transition-colors active:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="mr-1.5 font-mono text-xs text-slate-400">
                        #{b.sort_order}
                      </span>
                      <span className="font-semibold text-slate-900 break-words">
                        {b.name}
                      </span>
                    </div>
                    <Badge variant={b.is_active ? "default" : "secondary"} className="shrink-0">
                      {b.is_active ? "Active" : "Hidden"}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
                    <div className="font-mono text-sm font-semibold text-slate-900">
                      {b.fee_amount != null && b.fee_amount > 0 ? (
                        <span className="inline-flex items-center gap-0.5">
                          <IndianRupee className="h-3.5 w-3.5 text-primary" />
                          {Number(b.fee_amount).toLocaleString("en-IN")}
                        </span>
                      ) : (
                        <span className="text-xs font-sans font-normal text-slate-400">
                          Free / Unset
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 text-right text-slate-600">
                      {b.custom_qr_url ? (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                          <QrCode className="h-3.5 w-3.5 shrink-0" /> Custom QR
                        </span>
                      ) : b.upi_id ? (
                        <code className="break-all font-mono text-[11px]">{b.upi_id}</code>
                      ) : (
                        <span className="text-slate-400">Uses Startup QR</span>
                      )}
                    </div>
                  </div>

                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center justify-between gap-3 rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="block font-medium text-slate-800">Auto Payment</span>
                      <span className="block text-[11px] text-slate-500">
                        {b.auto_payment_enabled
                          ? "Enabled — shows QR right after enquiry"
                          : "Disabled — admin review before QR"}
                      </span>
                    </div>
                    <Switch
                      aria-label={`Toggle Auto Payment for ${b.name}`}
                      checked={Boolean(b.auto_payment_enabled)}
                      disabled={toggleBranchAutoMut.isPending}
                      onCheckedChange={(checked) => {
                        if (!data?.schemaReady) {
                          toast.info("Run database migrations first to toggle Auto Payment.");
                          return;
                        }
                        toggleBranchAutoMut.mutate({ id: b.id, enabled: checked });
                      }}
                      className="shrink-0"
                    />
                  </div>

                  <div onClick={(e) => e.stopPropagation()}>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => openEditBranch(b)}
                      className="min-h-[44px] w-full justify-center"
                    >
                      <Edit className="mr-1.5 h-4 w-4" />
                      Edit Fee
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Branch / Stream</TableHead>
                  <TableHead>Program Fee</TableHead>
                  <TableHead>QR Override</TableHead>
                  <TableHead>Auto Payment</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Edit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!activeCourse || activeCourse.branches.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center text-slate-500">
                      No branches configured for this course yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  activeCourse.branches.map((b) => (
                    <TableRow
                      key={b.id}
                      className="cursor-pointer hover:bg-slate-50/70"
                      onClick={() => openEditBranch(b)}
                    >
                      <TableCell className="font-mono text-xs text-slate-500">
                        {b.sort_order}
                      </TableCell>
                      <TableCell className="font-medium text-slate-900">{b.name}</TableCell>
                      <TableCell className="font-mono font-semibold text-slate-900">
                        {b.fee_amount != null && b.fee_amount > 0 ? (
                          <span className="inline-flex items-center gap-0.5">
                            <IndianRupee className="h-3.5 w-3.5 text-primary" />
                            {Number(b.fee_amount).toLocaleString("en-IN")}
                          </span>
                        ) : (
                          <span className="text-xs font-sans font-normal text-slate-400">Free / Unset</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {b.custom_qr_url ? (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                            <QrCode className="h-3.5 w-3.5" /> Custom QR
                          </span>
                        ) : b.upi_id ? (
                          <code className="break-all font-mono">{b.upi_id}</code>
                        ) : (
                          <span className="text-slate-400">Uses Startup QR</span>
                        )}
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-2">
                          <Switch
                            aria-label={`Toggle Auto Payment for ${b.name}`}
                            checked={Boolean(b.auto_payment_enabled)}
                            disabled={toggleBranchAutoMut.isPending}
                            onCheckedChange={(checked) => {
                              if (!data?.schemaReady) {
                                toast.info("Run database migrations first to toggle Auto Payment.");
                                return;
                              }
                              toggleBranchAutoMut.mutate({ id: b.id, enabled: checked });
                            }}
                          />
                          <span
                            className={`text-xs font-medium ${
                              b.auto_payment_enabled ? "text-emerald-700" : "text-slate-400"
                            }`}
                          >
                            {b.auto_payment_enabled ? "Auto ON" : "Manual"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={b.is_active ? "default" : "secondary"}>
                          {b.is_active ? "Active" : "Hidden"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        <Button variant="outline" size="sm" onClick={() => openEditBranch(b)}>
                          <Edit className="mr-1 h-3.5 w-3.5" />
                          Edit Fee
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      {/* Course Modal */}
      <Dialog open={Boolean(courseModal)} onOpenChange={(o) => !o && setCourseModal(null)}>
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] overflow-x-hidden overflow-y-auto rounded-xl p-4 sm:max-w-md sm:p-6">
          {courseModal && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveCourseMut.mutate(courseModal);
              }}
              className="space-y-4"
            >
              <DialogHeader className="pr-8 text-left">
                <DialogTitle>{courseModal.id ? "Edit Course" : "Add New Course"}</DialogTitle>
                <DialogDescription>
                  Add courses like B.Tech, B.Sc, BCA, MCA, MBA, or custom diploma tracks.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="course-name">Course Name</Label>
                  <Input
                    id="course-name"
                    required
                    value={courseModal.name}
                    onChange={(e) =>
                      setCourseModal((p) => (p ? { ...p, name: e.target.value } : p))
                    }
                    placeholder="e.g. B.Tech"
                    className="h-11 sm:h-9"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="course-order">Display Order</Label>
                  <Input
                    id="course-order"
                    type="number"
                    value={courseModal.sortOrder}
                    onChange={(e) =>
                      setCourseModal((p) => (p ? { ...p, sortOrder: e.target.value } : p))
                    }
                    className="h-11 sm:h-9"
                  />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5">
                  <Label htmlFor="course-active" className="min-w-0 flex-1">
                    Active in dropdown
                  </Label>
                  <Switch
                    id="course-active"
                    checked={courseModal.isActive}
                    onCheckedChange={(c) =>
                      setCourseModal((p) => (p ? { ...p, isActive: c } : p))
                    }
                    className="shrink-0"
                  />
                </div>
              </div>

              <DialogFooter className="flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-between">
                {courseModal.id ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[44px] w-full text-red-600 hover:bg-red-50 sm:min-h-0 sm:w-auto"
                    disabled={delCourseMut.isPending}
                    onClick={() => delCourseMut.mutate(courseModal.id!)}
                  >
                    <Trash2 className="mr-1.5 h-4 w-4" /> Delete
                  </Button>
                ) : (
                  <span className="hidden sm:inline" />
                )}
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCourseModal(null)}
                    className="min-h-[44px] w-full sm:min-h-0 sm:w-auto"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={saveCourseMut.isPending}
                    className="min-h-[44px] w-full sm:min-h-0 sm:w-auto"
                  >
                    Save Course
                  </Button>
                </div>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Branch Modal */}
      <Dialog open={Boolean(branchModal)} onOpenChange={(o) => !o && setBranchModal(null)}>
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] overflow-x-hidden overflow-y-auto rounded-xl p-4 sm:max-w-xl sm:p-6">
          {branchModal && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveBranchMut.mutate(branchModal);
              }}
              className="space-y-4"
            >
              <DialogHeader className="pr-8 text-left">
                <DialogTitle>{branchModal.id ? "Edit Branch & Fee" : "Add Branch"}</DialogTitle>
                <DialogDescription>
                  Each branch can define a distinct fee and optional custom UPI QR override.
                </DialogDescription>
              </DialogHeader>

              <div className="grid min-w-0 gap-3.5 sm:grid-cols-2">
                <div className="min-w-0 space-y-1 sm:col-span-2">
                  <Label htmlFor="branch-name">Branch Name</Label>
                  <Input
                    id="branch-name"
                    required
                    value={branchModal.name}
                    onChange={(e) =>
                      setBranchModal((p) => (p ? { ...p, name: e.target.value } : p))
                    }
                    placeholder="e.g. Computer Science & Engineering"
                    className="h-11 sm:h-9"
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <Label htmlFor="branch-fee">Branch Fee (INR)</Label>
                  <Input
                    id="branch-fee"
                    type="number"
                    min="0"
                    step="1"
                    value={branchModal.feeAmount}
                    onChange={(e) =>
                      setBranchModal((p) => (p ? { ...p, feeAmount: e.target.value } : p))
                    }
                    placeholder="e.g. 300"
                    className="h-11 font-mono sm:h-9"
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <Label htmlFor="branch-order">Display Order</Label>
                  <Input
                    id="branch-order"
                    type="number"
                    value={branchModal.sortOrder}
                    onChange={(e) =>
                      setBranchModal((p) => (p ? { ...p, sortOrder: e.target.value } : p))
                    }
                    className="h-11 sm:h-9"
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <Label htmlFor="branch-upi">Optional Branch UPI ID</Label>
                  <Input
                    id="branch-upi"
                    value={branchModal.upiId}
                    onChange={(e) =>
                      setBranchModal((p) => (p ? { ...p, upiId: e.target.value } : p))
                    }
                    placeholder="Leave blank to inherit Startup QR"
                    className="h-11 font-mono sm:h-9"
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <Label htmlFor="branch-note">Payment Note (optional)</Label>
                  <Input
                    id="branch-note"
                    value={branchModal.paymentNote}
                    onChange={(e) =>
                      setBranchModal((p) => (p ? { ...p, paymentNote: e.target.value } : p))
                    }
                    placeholder="e.g. B.Tech CSE Startup Track"
                    className="h-11 sm:h-9"
                  />
                </div>
                <div className="min-w-0 sm:col-span-2">
                  <QrUploadField
                    idPrefix="branch-qr"
                    customQrUrl={branchModal.customQrUrl}
                    onCustomQrChange={(u) =>
                      setBranchModal((p) => (p ? { ...p, customQrUrl: u } : p))
                    }
                    upiId={branchModal.upiId}
                    amount={branchModal.feeAmount ? Number(branchModal.feeAmount) : null}
                    note={branchModal.paymentNote || branchModal.name}
                  />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5 sm:col-span-2">
                  <div className="min-w-0 flex-1">
                    <Label htmlFor="branch-auto-pay" className="text-sm font-medium">
                      Auto Payment (show QR immediately after enquiry)
                    </Label>
                    <p className="text-xs text-slate-500">
                      Skip pending photo approval for this branch and show payment QR + fee immediately using branch UPI/QR or Global Default.
                    </p>
                  </div>
                  <Switch
                    id="branch-auto-pay"
                    checked={branchModal.autoPaymentEnabled}
                    onCheckedChange={(c) =>
                      setBranchModal((p) => (p ? { ...p, autoPaymentEnabled: c } : p))
                    }
                    className="shrink-0"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5 sm:col-span-2">
                  <Label htmlFor="branch-active" className="min-w-0 flex-1">
                    Active in dropdown
                  </Label>
                  <Switch
                    id="branch-active"
                    checked={branchModal.isActive}
                    onCheckedChange={(c) =>
                      setBranchModal((p) => (p ? { ...p, isActive: c } : p))
                    }
                    className="shrink-0"
                  />
                </div>
              </div>

              <DialogFooter className="flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-between">
                {branchModal.id ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[44px] w-full text-red-600 hover:bg-red-50 sm:min-h-0 sm:w-auto"
                    disabled={delBranchMut.isPending}
                    onClick={() => delBranchMut.mutate(branchModal.id!)}
                  >
                    <Trash2 className="mr-1.5 h-4 w-4" /> Delete Branch
                  </Button>
                ) : (
                  <span className="hidden sm:inline" />
                )}
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setBranchModal(null)}
                    className="min-h-[44px] w-full sm:min-h-0 sm:w-auto"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={saveBranchMut.isPending}
                    className="min-h-[44px] w-full sm:min-h-0 sm:w-auto"
                  >
                    Save Branch Fee
                  </Button>
                </div>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
