import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput } from 'react-native';
import { supabase } from '@/services/supabase';
import { Button } from '@/components/ui/Button';
import { Colors, Spacing, Typography } from '@/constants/theme';

export default function DebugScreen() {
    const [status, setStatus] = useState('Idle');
    const [result, setResult] = useState('');
    const [regSearch, setRegSearch] = useState('267325104085');

    async function checkConnection() {
        setStatus('Checking...');
        try {
            const { data, error } = await supabase.from('students').select('count', { count: 'exact', head: true });
            if (error) throw error;
            setStatus('Connection OK');
            setResult(`Total students: ${data || 'unknown'}`);
        } catch (e: any) {
            setStatus('Connection Failed');
            setResult(e.message);
        }
    }

    async function searchByReg() {
        setStatus(`Searching for "${regSearch}"...`);
        try {
            // Try exact
            const { data: exact, error: e1 } = await supabase.from('students').select('*').eq('reg_number', regSearch);
            // Try loose
            const { data: loose, error: e2 } = await supabase.from('students').select('*').ilike('reg_number', `%${regSearch}%`);
            
            setResult(JSON.stringify({
                exact: exact || e1?.message,
                loose: loose || e2?.message
            }, null, 2));
            setStatus('Done');
        } catch (e: any) {
            setStatus('Error Searching');
            setResult(e.message);
        }
    }

    async function listRecent() {
        setStatus('Fetching recent students...');
        try {
            const { data, error } = await supabase.from('students').select('*').limit(5);
            if (error) throw error;
            setResult(JSON.stringify(data, null, 2));
            setStatus('Done');
        } catch (e: any) {
            setStatus('Failed');
            setResult(e.message);
        }
    }

    return (
        <ScrollView style={styles.container}>
            <Text style={Typography.heading2}>DB Debug Utility</Text>
            <View style={styles.box}>
                <Text>Status: {status}</Text>
            </View>

            <View style={styles.form}>
                <Button title="Check Connection" onPress={checkConnection} />
                <Button title="List First 5 Students" onPress={listRecent} />
            </View>

            <View style={styles.form}>
                <TextInput 
                    style={styles.input} 
                    value={regSearch} 
                    onChangeText={setRegSearch} 
                    placeholder="Reg Number"
                />
                <Button title="Search Student" onPress={searchByReg} />
            </View>

            <View style={styles.resultBox}>
                <Text style={styles.resultText}>{result}</Text>
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, padding: 20, backgroundColor: '#f5f5f5' },
    box: { padding: 10, backgroundColor: '#ddd', marginBottom: 10 },
    form: { gap: 10, marginBottom: 20 },
    input: { backgroundColor: 'white', padding: 10, borderWidth: 1, borderColor: '#ccc' },
    resultBox: { padding: 10, backgroundColor: '#eee', minHeight: 200 },
    resultText: { fontFamily: 'monospace', fontSize: 12 }
});
