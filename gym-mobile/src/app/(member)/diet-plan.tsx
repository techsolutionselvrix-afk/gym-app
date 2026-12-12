import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/context/ThemeContext';
import { Radius } from '@/constants/theme';
import { Button, Card, EmptyState, Row, Screen, SectionHeader, TopBar, Type } from '@/components/ui/kit';

const GOAL = 8;
// One key per calendar day, so the count starts fresh each morning.
const waterKey = () => {
  const d = new Date();
  return `gymsync-water-${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

export default function DietPlanScreen() {
  const { theme } = useAppTheme();
  const [glasses, setGlasses] = useState(0);

  useEffect(() => {
    AsyncStorage.getItem(waterKey())
      .then((v) => { if (v) setGlasses(Math.min(GOAL, Number(v) || 0)); })
      .catch(() => {});
  }, []);

  const update = (n: number) => {
    const next = Math.max(0, Math.min(GOAL, n));
    setGlasses(next);
    AsyncStorage.setItem(waterKey(), String(next)).catch(() => {});
  };

  const done = glasses >= GOAL;

  return (
    <Screen>
      <TopBar title="Diet plan" backTo="/(member)/dashboard" />

      <Card style={{ padding: 20, marginBottom: 18 }}>
        <View style={styles.waterTop}>
          <View>
            <Text style={[Type.micro, { color: theme.secondaryText }]}>WATER TODAY</Text>
            <View style={styles.countRow}>
              <Text style={[Type.display, { color: done ? theme.primary : theme.text }]}>{glasses}</Text>
              <Text style={[Type.headline, { color: theme.secondaryText, marginBottom: 10 }]}>/ {GOAL} glasses</Text>
            </View>
          </View>
          {done ? <Ionicons name="checkmark-circle" size={32} color={theme.primary} /> : null}
        </View>

        <View style={styles.drops}>
          {Array.from({ length: GOAL }, (_, i) => {
            const full = i < glasses;
            return (
              <View key={i} style={[styles.drop, { backgroundColor: full ? theme.primarySoft : theme.elevated }]}>
                <Ionicons name={full ? 'water' : 'water-outline'} size={18}
                  color={full ? theme.primary : theme.secondaryText} />
              </View>
            );
          })}
        </View>

        <Row style={{ marginTop: 18 }}>
          <Button label={done ? 'Goal reached' : 'Add a glass'} icon="add" onPress={() => update(glasses + 1)}
            disabled={done} style={{ flex: 1 }} size="md" />
          <Button label="Undo" variant="secondary" onPress={() => update(glasses - 1)}
            disabled={glasses === 0} size="md" />
        </Row>
      </Card>

      <SectionHeader title="Meals" />
      <EmptyState
        icon="nutrition-outline"
        title="No diet plan yet"
        body="When your trainer assigns one, your meals and daily calorie goal will show up here."
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  waterTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  countRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 6 },
  drops: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  drop: { width: 36, height: 36, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
});
