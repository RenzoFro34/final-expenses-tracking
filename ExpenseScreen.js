import React, { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  Button,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
} from 'react-native';
import { PieChart } from 'react-native-chart-kit';
import { useSQLiteContext } from 'expo-sqlite';

const FILTER_ALL = 'ALL';
const FILTER_WEEK = 'WEEK';
const FILTER_MONTH = 'MONTH';

function getFilterLabel(filter) {
  switch (filter) {
    case FILTER_WEEK:
      return 'This Week';
    case FILTER_MONTH:
      return 'This Month';
    default:
      return 'All Time';
  }
}

function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function getWeekBounds(date = new Date()) {
  const d = new Date(date);
  const day = d.getDay(); // 0 Sun, 1 Mon, ...
  const diffToMonday = (day + 6) % 7; // 0 if Mon, 6 if Sun
  const start = new Date(d);
  start.setDate(d.getDate() - diffToMonday);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(start.getDate() + 7);
  end.setHours(0, 0, 0, 0);

  return { start, end };
}

function getMonthBounds(date = new Date()) {
  const year = date.getFullYear();
  const month = date.getMonth(); // 0–11

  const start = new Date(year, month, 1);
  start.setHours(0, 0, 0, 0);

  const end = new Date(year, month + 1, 1);
  end.setHours(0, 0, 0, 0);

  return { start, end };
}

const COLORS = ['#04af12ff', '#f0ae06ff', '#016ff5ff', '#e90808ff', '#430ce7ff', '#f37ae3ff', '#03c9faff'];

export default function ExpenseScreen() {
  const db = useSQLiteContext();

  // Base state
  const [expenses, setExpenses] = useState([]);
  const [filter, setFilter] = useState(FILTER_ALL);

  // New expense form state
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [note, setNote] = useState('');

    const [editingExpense, setEditingExpense] = useState(null);
  const [editAmount, setEditAmount] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editDate, setEditDate] = useState('');

  useEffect(() => {
    async function setup() {
      // Create table with date column
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS expenses (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          amount REAL NOT NULL,
          category TEXT NOT NULL,
          note TEXT,
          date TEXT NOT NULL
        );
      `);

      await loadExpenses();
    }

    setup();
  }, [db]);

    const loadExpenses = async () => {
      const rows = await db.getAllAsync(
        'SELECT * FROM expenses ORDER BY date DESC, id DESC;'
      );
      setExpenses(rows);
    };
  
  
  
  const addExpense = async () => {
    const amountNumber = parseFloat(amount);
    if (isNaN(amountNumber) || amountNumber <= 0) {
      return; // basic validation
    }

    const trimmedCategory = category.trim();
    const trimmedNote = note.trim();
    if (!trimmedCategory) {
      return;
    }

    const isoDate = getTodayIsoDate(); // auto-set date to today

    await db.runAsync(
      'INSERT INTO expenses (amount, category, note, date) VALUES (?, ?, ?, ?);',
      [amountNumber, trimmedCategory, trimmedNote || null, isoDate]
    );

    setAmount('');
    setCategory('');
    setNote('');

    loadExpenses();
  };

  const filteredExpenses = useMemo(() => {
    if (!expenses || expenses.length === 0) return [];

    if (filter === FILTER_ALL) {
      return expenses;
    }

    const now = new Date();

    if (filter === FILTER_WEEK) {
      const { start, end } = getWeekBounds(now);
      return expenses.filter((exp) => {
        const d = new Date(exp.date);
        return d >= start && d < end;
      });
    }

    if (filter === FILTER_MONTH) {
      const { start, end } = getMonthBounds(now);
      return expenses.filter((exp) => {
        const d = new Date(exp.date);
        return d >= start && d < end;
      });
    }

    return expenses;
  }, [expenses, filter]);

  const overallTotal = useMemo(() => {
    return filteredExpenses.reduce(
      (sum, exp) => sum + Number(exp.amount || 0),
      0
    );
  }, [filteredExpenses]);

  const totalsByCategory = useMemo(() => {
    const map = {};
    for (const exp of filteredExpenses) {
      const cat = exp.category || 'Uncategorized';
      const amt = Number(exp.amount || 0);
      map[cat] = (map[cat] || 0) + amt;
    }
    return map;
  }, [filteredExpenses]);

  const pieData = useMemo(() => {
    return Object.entries(totalsByCategory).map(([name, value], idx) => ({
      name,
      population: Number(value),
      color: COLORS[idx % COLORS.length],
      legendFontColor: '#e5e7eb',
      legendFontSize: 12,
    }));
  }, [totalsByCategory]);

   const startEditing = (expense) => {
    setEditingExpense(expense);
    setEditAmount(String(expense.amount));
    setEditCategory(expense.category);
    setEditNote(expense.note || '');
    setEditDate(expense.date || getTodayIsoDate());
  };

  const cancelEdit = () => {
    setEditingExpense(null);
    setEditAmount('');
    setEditCategory('');
    setEditNote('');
    setEditDate('');
  };

  const saveEdit = async () => {
    if (!editingExpense) return;

    const amountNumber = parseFloat(editAmount);
    if (isNaN(amountNumber) || amountNumber <= 0) {
      return;
    }

    const trimmedCategory = editCategory.trim();
    const trimmedNote = editNote.trim();
    const trimmedDate = editDate.trim();

    if (!trimmedCategory || !trimmedDate) {
      return;
    }

    await db.runAsync(
      `
      UPDATE expenses
      SET amount = ?, category = ?, note = ?, date = ?
      WHERE id = ?;
    `,
      [
        amountNumber,
        trimmedCategory,
        trimmedNote || null,
        trimmedDate,
        editingExpense.id,
      ]
    );

    cancelEdit();
    loadExpenses();
  };

    const deleteExpense = async (id) => {
    await db.runAsync('DELETE FROM expenses WHERE id = ?;', [id]);
    loadExpenses();
  };

  const renderExpense = ({ item }) => (
    <View style={styles.expenseRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.expenseAmount}>
          ${Number(item.amount).toFixed(2)}
        </Text>
        <Text style={styles.expenseCategory}>{item.category}</Text>
        {item.note ? (
          <Text style={styles.expenseNote}>{item.note}</Text>
        ) : null}
        <Text style={styles.expenseDate}>{item.date}</Text>
      </View>

      <View style={styles.rowButtons}>
        <TouchableOpacity onPress={() => startEditing(item)}>
          <Text style={styles.edit}>Edit</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => deleteExpense(item.id)}>
          <Text style={styles.delete}>✕</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

   const filterLabel = getFilterLabel(filter);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <TouchableWithoutFeedback onPress={() => Keyboard.dismiss()}>
        <SafeAreaView style={styles.container}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 24 }}
          >
      <Text style={styles.heading}>Advanced Student Expense Tracker</Text>

      {/* Filter Buttons */}
      <View style={styles.filterRow}>
        <TouchableOpacity
          style={[
            styles.filterButton,
            filter === FILTER_ALL && styles.filterButtonActive,
          ]}
          onPress={() => setFilter(FILTER_ALL)}
        >
          <Text
            style={[
              styles.filterButtonText,
              filter === FILTER_ALL && styles.filterButtonTextActive,
            ]}
          >
            All
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.filterButton,
            filter === FILTER_WEEK && styles.filterButtonActive,
          ]}
          onPress={() => setFilter(FILTER_WEEK)}
        >
          <Text
            style={[
              styles.filterButtonText,
              filter === FILTER_WEEK && styles.filterButtonTextActive,
            ]}
          >
            This Week
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.filterButton,
            filter === FILTER_MONTH && styles.filterButtonActive,
          ]}
          onPress={() => setFilter(FILTER_MONTH)}
        >
          <Text
            style={[
              styles.filterButtonText,
              filter === FILTER_MONTH && styles.filterButtonTextActive,
            ]}
          >
            This Month
          </Text>
        </TouchableOpacity>
      </View>

      {/* Overall Total */}
      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>
          Total Spending ({filterLabel})
        </Text>
        <Text style={styles.summaryAmount}>
          ${overallTotal.toFixed(2)}
        </Text>
      </View>

      {pieData.length > 0 && (
        <View style={{ alignItems: 'center', marginBottom: 8 }}>
          <PieChart
            data={pieData}
            width={Dimensions.get('window').width - 32}
            height={160}
            chartConfig={{
              backgroundGradientFrom: '#111827',
              backgroundGradientTo: '#111827',
              color: (opacity = 1) => `rgba(255,255,255, ${opacity})`,
              labelColor: (opacity = 1) => `rgba(229,231,235, ${opacity})`,
            }}
            accessor="population"
            backgroundColor="transparent"
            paddingLeft="15"
            absolute
          />
        </View>
      )}

      {/* Totals by Category */}
      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>
          By Category ({filterLabel})
        </Text>
        {Object.keys(totalsByCategory).length === 0 ? (
          <Text style={styles.empty}>No expenses for this filter.</Text>
        ) : (
          Object.entries(totalsByCategory).map(([cat, total]) => (
            <Text key={cat} style={styles.categoryRow}>
              • {cat}: ${total.toFixed(2)}
            </Text>
          ))
        )}
      </View>

      {/* Add Expense Form */}
      <View style={styles.form}>
        <Text style={styles.formTitle}>Add New Expense</Text>
        <TextInput
          style={styles.input}
          placeholder="Amount (e.g. 12.50)"
          placeholderTextColor="#9ca3af"
          keyboardType="numeric"
          value={amount}
          onChangeText={setAmount}
        />
        <TextInput
          style={styles.input}
          placeholder="Category (Food, Books, Rent...)"
          placeholderTextColor="#9ca3af"
          value={category}
          onChangeText={setCategory}
        />
        <TextInput
          style={styles.input}
          placeholder="Note (optional)"
          placeholderTextColor="#9ca3af"
          value={note}
          onChangeText={setNote}
        />
        <Button title="Add Expense" onPress={addExpense} />
      </View>

      {/* Expense List (inline so entire screen scrolls) */}
      <View style={{ marginTop: 8 }}>
        {filteredExpenses.length === 0 ? (
          <Text style={styles.empty}>No expenses yet.</Text>
        ) : (
          filteredExpenses.map((item) => (
            <View key={item.id} style={styles.expenseRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.expenseAmount}>${Number(item.amount).toFixed(2)}</Text>
                <Text style={styles.expenseCategory}>{item.category}</Text>
                {item.note ? <Text style={styles.expenseNote}>{item.note}</Text> : null}
                <Text style={styles.expenseDate}>{item.date}</Text>
              </View>

              <View style={styles.rowButtons}>
                <TouchableOpacity onPress={() => startEditing(item)}>
                  <Text style={styles.edit}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => deleteExpense(item.id)}>
                  <Text style={styles.delete}>✕</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </View>

      {/* Edit Panel */}
      {editingExpense && (
        <View style={styles.editPanel}>
          <Text style={styles.editTitle}>Edit Expense</Text>
          <TextInput
            style={styles.input}
            placeholder="Amount"
            placeholderTextColor="#9ca3af"
            keyboardType="numeric"
            value={editAmount}
            onChangeText={setEditAmount}
          />
          <TextInput
            style={styles.input}
            placeholder="Category"
            placeholderTextColor="#9ca3af"
            value={editCategory}
            onChangeText={setEditCategory}
          />
          <TextInput
            style={styles.input}
            placeholder="Note"
            placeholderTextColor="#9ca3af"
            value={editNote}
            onChangeText={setEditNote}
          />
          <TextInput
            style={styles.input}
            placeholder="Date (YYYY-MM-DD)"
            placeholderTextColor="#9ca3af"
            value={editDate}
            onChangeText={setEditDate}
          />
          <View style={styles.editButtonsRow}>
            <Button title="Save" onPress={saveEdit} />
            <Button title="Cancel" color="#6b7280" onPress={cancelEdit} />
          </View>
        </View>
      )}
          </ScrollView>
        </SafeAreaView>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );

}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#111827' },

  heading: {
    fontSize: 22,
    fontWeight: '700',
    color: '#f9fafb',
    marginBottom: 12,
  },

  filterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 8,
    marginHorizontal: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#374151',
    alignItems: 'center',
  },
  filterButtonActive: {
    backgroundColor: '#10b981',
    borderColor: '#10b981',
  },
  filterButtonText: {
    color: '#e5e7eb',
    fontSize: 13,
    fontWeight: '500',
  },
  filterButtonTextActive: {
    color: '#111827',
    fontWeight: '700',
  },

  summaryCard: {
    backgroundColor: '#1f2937',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  summaryTitle: {
    color: '#d1d5db',
    fontSize: 14,
    marginBottom: 4,
  },
  summaryAmount: {
    color: '#fbbf24',
    fontSize: 18,
    fontWeight: '700',
  },
  categoryRow: {
    color: '#e5e7eb',
    fontSize: 13,
  },

  form: {
    marginTop: 8,
    marginBottom: 8,
    gap: 8,
    backgroundColor: '#1f2937',
    padding: 12,
    borderRadius: 8,
  },
  formTitle: {
    color: '#e5e7eb',
    fontWeight: '600',
    marginBottom: 4,
  },
  input: {
    padding: 8,
    backgroundColor: '#111827',
    color: '#f9fafb',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#374151',
    fontSize: 14,
  },

  expenseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1f2937',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  expenseAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fbbf24',
  },
  expenseCategory: {
    fontSize: 14,
    color: '#e5e7eb',
  },
  expenseNote: {
    fontSize: 12,
    color: '#9ca3af',
  },
  expenseDate: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
  },
  rowButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
    gap: 8,
  },
  edit: {
    color: '#60a5fa',
    fontSize: 13,
    marginRight: 4,
  },
  delete: {
    color: '#f87171',
    fontSize: 18,
  },

  empty: {
    color: '#9ca3af',
    marginTop: 12,
    textAlign: 'center',
  },

  editPanel: {
    backgroundColor: '#111827',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#4b5563',
    marginTop: 8,
  },
  editTitle: {
    color: '#f9fafb',
    fontWeight: '600',
    marginBottom: 4,
  },
  editButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
});

