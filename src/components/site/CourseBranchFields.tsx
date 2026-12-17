import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Label } from "@/components/ui/label";
import {
  FALLBACK_PROGRAM_CATALOG,
  getPublicProgramCatalog,
  type ProgramCourse,
} from "@/lib/startup-catalog.functions";

interface CourseBranchFieldsProps {
  courseName: string;
  branchName: string;
  onCourseChange: (name: string) => void;
  onBranchChange: (name: string) => void;
  courseError?: string | undefined;
  branchError?: string | undefined;
  required?: boolean;
}

export function CourseBranchFields({
  courseName,
  branchName,
  onCourseChange,
  onBranchChange,
  courseError,
  branchError,
  required = true,
}: CourseBranchFieldsProps) {
  const { data } = useQuery({
    queryKey: ["public-program-catalog"],
    queryFn: () => getPublicProgramCatalog(),
    staleTime: 60_000,
  });

  const courses: ProgramCourse[] = data?.courses ?? FALLBACK_PROGRAM_CATALOG;
  const selectedCourseObj = courses.find((c) => c.name === courseName) ?? null;
  const branches = selectedCourseObj?.branches ?? [];

  useEffect(() => {
    if (courseName && selectedCourseObj && branchName) {
      const stillValid = selectedCourseObj.branches.some((b) => b.name === branchName);
      if (!stillValid) {
        onBranchChange("");
      }
    }
  }, [branchName, courseName, onBranchChange, selectedCourseObj]);

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="courseName">Course / Degree</Label>
        <select
          id="courseName"
          name="courseName"
          required={required}
          value={courseName}
          onChange={(e) => {
            onCourseChange(e.target.value);
            onBranchChange("");
          }}
          aria-invalid={Boolean(courseError)}
          className="h-10 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <option value="">Select your course (e.g. B.Tech, B.Sc)</option>
          {courses.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
        {courseError && (
          <p role="alert" className="text-xs text-destructive">
            {courseError}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="branchName">Branch / Specialization</Label>
        <select
          id="branchName"
          name="branchName"
          required={required}
          disabled={!courseName}
          value={branchName}
          onChange={(e) => onBranchChange(e.target.value)}
          aria-invalid={Boolean(branchError)}
          className="h-10 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none disabled:cursor-not-allowed disabled:opacity-60 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <option value="">
            {courseName ? "Select your branch / stream" : "Choose a course first"}
          </option>
          {branches.map((b) => (
            <option key={b.id} value={b.name}>
              {b.name}
            </option>
          ))}
        </select>
        {branchError && (
          <p role="alert" className="text-xs text-destructive">
            {branchError}
          </p>
        )}
      </div>
    </>
  );
}
