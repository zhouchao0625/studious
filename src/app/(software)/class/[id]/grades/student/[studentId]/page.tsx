"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { PageLayout, PageHeader } from "@/components/ui/page-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { DataTable } from "@/components/ui/data-table";
import { 
  ArrowLeft,
  Download,
  Edit,
  CheckCircle,
  X,
  ClipboardList,
  ExternalLink
} from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";
import { RouterOutputs, trpc } from "@/lib/trpc";
import { useSelector } from "react-redux";
import { RootState } from "@/store/store";
import { calculateTrend, getTrendIcon, getGradeColor } from "@/lib/utils";

export default function StudentGrades() {
  const params = useParams();
  const router = useRouter();
  const classId = params.id as string;
  const studentId = params.studentId as string;
  const [editingGrades, setEditingGrades] = useState<{[key: string]: string}>({});
  const t = useTranslations('individualGrades');
  const tCommon = useTranslations('common');
  
  const appState = useSelector((state: RootState) => state.app);
  const isStudent = appState.user.student;
  
  const { data: classData, isLoading: classLoading } = trpc.class.get.useQuery({ classId });
  const { data: studentGrades, isLoading: gradesLoading, refetch } = trpc.class.getGrades.useQuery({ classId, userId: studentId });
  const updateGrade = trpc.class.updateGrade.useMutation({ onSuccess: () => refetch() });

  const student = classData?.class?.students.find(s => s.id === studentId);
  const grades = studentGrades?.grades ?? [];

  // Grade table columns
  const gradeColumns: ColumnDef<RouterOutputs["class"]["getGrades"]["grades"][number]>[] = [
    {
      id: "assignmentTitle",
      accessorKey: "assignment.title",
      header: t('table.assignment'),
      cell: ({ row }) => {
        const grade = row.original;
        return (
          <div className="font-medium">
            {grade.assignment.title}
          </div>
        );
      },
      filterFn: (row, id, value) => {
        const searchValue = String(value || '').toLowerCase().trim();
        if (!searchValue) return true;
        const assignmentTitle = row.original.assignment.title?.toLowerCase() || '';
        return assignmentTitle.includes(searchValue);
      },
    },
    {
      accessorKey: "grade",
      header: t('table.grade'),
      cell: ({ row }) => {
        const grade = row.original;
        const hasRubric = grade.assignment.markScheme !== null;
        const isEditing = !isStudent && !hasRubric && editingGrades[grade.assignment.id] !== undefined;
        
        // Read-only view for students
        if (isStudent) {
          const percentage = grade.gradeReceived && grade.assignment.maxGrade
            ? (grade.gradeReceived / grade.assignment.maxGrade) * 100
            : null;
          return (
            <div className="w-24 text-center">
              {grade.gradeReceived ? (
                <div className={`font-medium ${getGradeColor(percentage)}`}>
                  {grade.gradeReceived}
                </div>
              ) : (
                <span className="text-muted-foreground">-</span>
              )}
            </div>
          );
        }
        
        // If assignment has a rubric, show grade with button to open assignment
        if (hasRubric) {
          const percentage = grade.gradeReceived && grade.assignment.maxGrade
            ? (grade.gradeReceived / grade.assignment.maxGrade) * 100
            : null;
          return (
            <div className="flex items-center justify-center gap-2">
              <div className="w-16 text-center">
                {grade.gradeReceived ? (
                  <div className={`font-medium ${getGradeColor(percentage)}`}>
                    {grade.gradeReceived}
                  </div>
                ) : (
                  <span className="text-muted-foreground">-</span>
                )}
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => router.push(`/class/${classId}/assignment/${grade.assignment.id}`)}
                className="h-6 px-2 text-xs shrink-0"
              >
                <ExternalLink className="h-3 w-3 mr-1" />
                {t('grade')}
              </Button>
            </div>
          );
        }
        
        // Editable view for teachers (no rubric)
        if (isEditing) {
          return (
            <div className="flex items-center justify-center gap-1 w-32">
              <Input
                type="number"
                value={editingGrades[grade.assignment.id]}
                onChange={(e) => handleGradeChange(grade.assignment.id, e.target.value)}
                className="w-16 text-center"
                max={grade.assignment.maxGrade || undefined}
                min={0}
                autoFocus
              />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => saveGrade(grade.assignment.id, grade.id)}
                disabled={updateGrade.isPending}
                className="h-6 w-6 p-0 shrink-0"
              >
                <CheckCircle className="h-4 w-4 text-green-600" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => cancelEditing(grade.assignment.id)}
                className="h-6 w-6 p-0 shrink-0"
              >
                <X className="h-4 w-4 text-red-600" />
              </Button>
            </div>
          );
        }

        const percentage = grade.gradeReceived && grade.assignment.maxGrade
          ? (grade.gradeReceived / grade.assignment.maxGrade) * 100
          : null;
        return (
          <div className="w-24 text-center group relative">
            {grade.gradeReceived ? (
              <div 
                className="cursor-pointer hover:bg-muted/50 p-1 rounded border border-transparent hover:border-border inline-block"
                onClick={() => startEditing(grade.assignment.id, grade.gradeReceived?.toString() || '')}
              >
                <div className={`font-medium ${getGradeColor(percentage)}`}>
                  {grade.gradeReceived}
                </div>
                <Edit className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity absolute -top-1 -right-1" />
              </div>
            ) : (
              <div 
                className="cursor-pointer hover:bg-muted/50 p-1 rounded border border-transparent hover:border-border inline-block"
                onClick={() => startEditing(grade.assignment.id, '')}
              >
                <span className="text-muted-foreground">-</span>
                <Edit className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity absolute -top-1 -right-1" />
              </div>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "assignment.maxGrade",
      header: t('table.total'),
      cell: ({ row }) => {
        const grade = row.original;
        return (
          <div className="w-20 text-center text-muted-foreground">
            {grade.assignment.maxGrade || "—"}
          </div>
        );
      },
    },
    {
      accessorKey: "percentage",
      header: t('table.percentage'),
      cell: ({ row }) => {
        const grade = row.original;
        const percentage = grade.gradeReceived ? 
          (grade.gradeReceived / (grade.assignment.maxGrade || 1) * 100).toFixed(1) : null;
        
        return (
          <div className="w-24 text-center">
            {percentage ? `${percentage}%` : (
              <span className="text-muted-foreground">-</span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "status",
      header: t('table.status'),
      cell: ({ row }) => {
        const grade = row.original;
        return (
          <div className="w-28 flex justify-center">
            <Badge variant={
              grade.gradeReceived !== null ? "default" : "secondary"
            }>
              {grade.gradeReceived !== null ? t('status.graded') : t('status.pending')}
            </Badge>
          </div>
        );
      },
    },
    {
      accessorKey: "submitted",
      header: t('table.submitted'),
      cell: ({ row }) => {
        const grade = row.original;
        return (
          <div className="w-32 text-center">
            <span className="text-sm text-muted-foreground">
              {grade.submittedAt ? new Date(grade.submittedAt).toLocaleDateString() : '—'}
            </span>
          </div>
        );
      },
    },
  ];

  if (classLoading || gradesLoading) {
    return (
      <PageLayout>
        <div className="space-y-4">
          <div className="h-8 w-48 bg-muted rounded" />
          <Card className="mb-6">
            <CardContent className="pt-6">
              <div className="flex items-center space-x-4">
                <div className="h-16 w-16 bg-muted rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="h-6 w-64 bg-muted rounded" />
                  <div className="h-4 w-48 bg-muted rounded" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <div className="h-5 w-40 bg-muted rounded" />
            </CardHeader>
            <CardContent>
              <div className="h-40 w-full bg-muted rounded" />
            </CardContent>
          </Card>
        </div>
      </PageLayout>
    );
  }

  if (!student) {
    return (
      <PageLayout>
        <div className="text-center py-8">
          <h2 className="text-2xl font-bold text-muted-foreground">{t('studentNotFound')}</h2>
          <Button 
            className="mt-4"
            onClick={() => window.history.back()}
          >
            {t('goBack')}
          </Button>
        </div>
      </PageLayout>
    );
  }

  const startEditing = (assignmentId: string, currentValue: string) => {
    setEditingGrades(prev => ({
      ...prev,
      [assignmentId]: currentValue
    }));
  };

  const handleGradeChange = (assignmentId: string, value: string) => {
    setEditingGrades(prev => ({
      ...prev,
      [assignmentId]: value
    }));
  };

  const saveGrade = async (assignmentId: string, submissionId: string) => {
    const editedValue = editingGrades[assignmentId];
    if (editedValue !== undefined) {
      await updateGrade.mutateAsync({
        classId,
        assignmentId,
        submissionId,
        gradeReceived: editedValue === "" ? null : Number(editedValue)
      });
      setEditingGrades(prev => {
        const newState = { ...prev };
        delete newState[assignmentId];
        return newState;
      });
    }
  };

  const cancelEditing = (assignmentId: string) => {
    setEditingGrades(prev => {
      const newState = { ...prev };
      delete newState[assignmentId];
      return newState;
    });
  };


  // Calculate overall grade
  let totalWeighted = 0;
  let totalWeight = 0;
  for (const g of grades) {
    if (g.gradeReceived != null && g.assignment.maxGrade && g.assignment.weight) {
      totalWeighted += (g.gradeReceived / g.assignment.maxGrade) * g.assignment.weight;
      totalWeight += g.assignment.weight;
    }
  }
  const overallGrade = totalWeight > 0 ? (totalWeighted / totalWeight) * 100 : 0;
  const completedAssignments = grades.filter(g => g.gradeReceived != null).length;
  const totalAssignments = grades.length;

  const trend = calculateTrend(grades);

  return (
    <PageLayout>
      <PageHeader 
        title={isStudent ? t('myGrades') : `${student.profile?.displayName || student.username} - ${t('studentGrades')}`}
        description={isStudent ? t('viewYourGrades') : t('individualManagement')}
      >
        <div className="flex items-center space-x-2">
          {!isStudent && (
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4 mr-2" />
              {t('export')}
            </Button>
          )}
          <Button 
            variant="outline" 
            onClick={() => window.history.back()}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            {t('back')}
          </Button>
        </div>
      </PageHeader>

      {/* Student Info */}
      <Card className="mb-6">
        <CardContent className="pt-6">
          <div className="flex items-center space-x-4">
            <Avatar className="h-16 w-16">
              <AvatarImage src={student.profile?.profilePicture || ""} />
              <AvatarFallback>
                {student.profile?.displayName?.substring(0, 2).toUpperCase() || student.username.substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <h2 className="text-2xl font-bold">
                {isStudent ? t('yourPerformance') : student.username}
              </h2>
              {isStudent && (
                <p className="text-muted-foreground">{t('trackProgress')}</p>
              )}
            </div>
            <div className="grid grid-cols-3 gap-6 text-center">
              <div>
                <div className={`text-2xl font-bold ${getGradeColor(overallGrade)} h-8`}>
                  {overallGrade.toFixed(1)}%
                </div>
                <p className="text-sm text-muted-foreground">{t('overallGrade')}</p>
              </div>
              <div>
                <div className="text-2xl font-bold text-foreground h-8">
                  {completedAssignments}/{totalAssignments}
                </div>
                <p className="text-sm text-muted-foreground">{t('completed')}</p>
              </div>
              <div>
                <div className="flex items-center justify-center text-2xl h-8">
                  {getTrendIcon(trend)}
                </div>
                <p className="text-sm text-muted-foreground">{t('trend')}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Assignments Table */}
      <Card>
        <CardHeader>
          <CardTitle>{isStudent ? t('yourGrades') : t('assignments')}</CardTitle>
        </CardHeader>
        <CardContent>
          {grades.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title={t('empty.title')}
              description={t('empty.description')}
            />
          ) : (
            <DataTable
              columns={gradeColumns}
              data={grades}
              searchKey="assignmentTitle"
              searchPlaceholder={t('searchPlaceholder')}
            />
          )}
        </CardContent>
      </Card>
    </PageLayout>
  );
}
