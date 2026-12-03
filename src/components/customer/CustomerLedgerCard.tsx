import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { CustomerMonthSummary } from '../../core/types';
import { formatINR } from '../../core/math';
import { generateCustomerMonthlyPDF } from '../../core/pdf';
import { colors } from '../../core/theme';
import { confirmDelete, showErrorAlert } from '../../core/confirm';

interface CustomerLedgerCardProps {
  summary: CustomerMonthSummary;
  onToggleSettlement: (customerName: string, monthStr: string) => void;
  onDeleteBill: (id: string) => void;
}

export const CustomerLedgerCard = React.memo(function CustomerLedgerCard({
  summary,
  onToggleSettlement,
  onDeleteBill,
}: CustomerLedgerCardProps) {
  const isPaid = summary.status === 'PAID';
  const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);

  const handleDownloadPDF = async () => {
    try {
      setIsDownloadingPDF(true);
      await generateCustomerMonthlyPDF(
        summary.customerName,
        summary.monthStr,
        summary.bills,
        summary.status
      );
    } catch (err: any) {
      console.error('Failed to generate customer PDF:', err);
      showErrorAlert(
        'PDF Export Failed',
        'Could not generate the customer PDF statement.',
        err?.message || String(err)
      );
    } finally {
      setIsDownloadingPDF(false);
    }
  };

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View>
          <Text style={styles.name}>{summary.customerName}</Text>
          <Text style={styles.monthLabel}>Billing Month: {summary.monthStr}</Text>
        </View>
        <Badge
          label={isPaid ? 'PAID' : 'UNPAID'}
          variant={isPaid ? 'settled' : 'due'}
        />
      </View>

      {/* Bills List for this month */}
      <View style={styles.billsList}>
        {summary.bills.length === 0 ? (
          <Text style={styles.emptyText}>No sales bills logged for this month.</Text>
        ) : (
          summary.bills.map((bill) => (
            <View key={bill.id} style={styles.billRow}>
              <View style={styles.billMeta}>
                <Text style={styles.billDate}>{bill.date}</Text>
                {bill.billNumber ? (
                  <Text style={styles.billNumber}>#{bill.billNumber}</Text>
                ) : null}
              </View>
              <View style={styles.billRight}>
                <Text style={styles.billAmount}>{formatINR(bill.amount)}</Text>
                <Pressable
                  onPress={() =>
                    confirmDelete(
                      'bill',
                      () => onDeleteBill(bill.id),
                      bill.billNumber ? `Bill #${bill.billNumber}` : `₹${formatINR(bill.amount)}`
                    )
                  }
                  hitSlop={8}
                  style={styles.deleteButton}
                >
                  <Feather name="trash-2" size={13} color={colors.danger} />
                </Pressable>
              </View>
            </View>
          ))
        )}
      </View>

      {/* Footer Dues & Whole Month Settlement / PDF Actions */}
      <View style={styles.footer}>
        <View>
          <Text style={styles.dueLabel}>Whole Month Total Due</Text>
          <Text style={[styles.dueAmount, isPaid && styles.settledDueAmount]}>
            {formatINR(summary.totalDue)}
          </Text>
        </View>

        <View style={styles.actionsRow}>
          <Button
            title={isDownloadingPDF ? 'Exporting...' : 'PDF Statement'}
            variant="secondary"
            disabled={isDownloadingPDF}
            icon={<Feather name="file-text" size={13} color={colors.textPrimary} />}
            onPress={handleDownloadPDF}
            style={styles.pdfBtn}
          />
          <Button
            title={isPaid ? 'Mark Month Unpaid' : 'Mark Month as Paid'}
            variant={isPaid ? 'secondary' : 'success'}
            icon={
              isPaid ? (
                <Feather name="rotate-ccw" size={13} color={colors.textSecondary} />
              ) : (
                <Feather name="check" size={13} color={colors.textPrimary} />
              )
            }
            onPress={() => onToggleSettlement(summary.customerName, summary.monthStr)}
            style={styles.settleBtn}
          />
        </View>
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  card: {
    marginBottom: 14,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: 10,
    marginBottom: 10,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  monthLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  billsList: {
    gap: 6,
    marginBottom: 12,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 12,
    fontStyle: 'italic',
    paddingVertical: 6,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.appBackground,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  billMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  billDate: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  billNumber: {
    fontSize: 11,
    color: colors.textSecondary,
    backgroundColor: colors.elevatedSurface,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    fontFamily: 'monospace',
    borderWidth: 1,
    borderColor: colors.border,
  },
  billRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  billAmount: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    fontFamily: 'monospace',
  },
  deleteButton: {
    padding: 3,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
    flexWrap: 'wrap',
    gap: 10,
  },
  dueLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  dueAmount: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.danger,
    fontFamily: 'monospace',
    marginTop: 2,
  },
  settledDueAmount: {
    color: colors.brandHighlight,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  pdfBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  settleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
});
