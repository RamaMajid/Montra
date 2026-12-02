export type InsightSeverity = 'info' | 'warning' | 'critical';

export interface FinancialInsightItem {
    id: number;
    rule_key: string;
    title: string;
    description: string;
    severity: InsightSeverity;
    period_start: string | null;
    period_end: string | null;
    supporting_data: Record<string, unknown> | null;
    is_read: boolean;
    generated_at: string;
}

export interface IntelligenceSummary {
    total_insights: number;
    unread_insights: number;
    by_severity: {
        critical: number;
        warning: number;
        info: number;
    };
}

export interface IntelligenceFilters {
    rule_key: string | null;
    severity: InsightSeverity | null;
    is_read: string | null;
}

export interface IntelligencePageProps {
    summary: IntelligenceSummary;
    insights: FinancialInsightItem[];
    notice: string;
    filters: IntelligenceFilters;
}
