import { useEffect, useState } from 'react';
import { Button, Image, Platform, StyleSheet, Text, View } from 'react-native';
import {
  DocumentFormat,
  GoapptivDocumentScanner,
  ScannerMode,
} from 'goapptiv-document-scanner-rn';

const goapptivDocumentScanner = new GoapptivDocumentScanner();

export default function App() {
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Delivers a scan the user finished after Android killed the app.
    const recoveredScans =
      goapptivDocumentScanner.addRecoveredScanResultListener((result) => {
        const image = result.images[0];
        if (image != null) setImagePath(image);
      });
    return () => recoveredScans.remove();
  }, []);

  const scan = async (fromGallery: boolean) => {
    setError(null);
    try {
      if (Platform.OS === 'android') {
        const result = await goapptivDocumentScanner.scanDocument({
          documentFormat: DocumentFormat.jpeg,
          isGalleryImport: fromGallery,
          mode: ScannerMode.baseMode,
        });
        setImagePath(result.images[0] ?? null);
      } else {
        const path = fromGallery
          ? await GoapptivDocumentScanner.getPictureFromGallery({
              letUserCropImage: true,
            })
          : await GoapptivDocumentScanner.getPicture({
              letUserCropImage: true,
            });
        if (path != null) {
          console.log(path);
          setImagePath(path);
        }
      }
    } catch (e) {
      console.log(e);
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Plugin example app</Text>
      {imagePath != null && (
        <Image
          testID="scanned-image"
          source={{ uri: `file://${imagePath}` }}
          style={styles.image}
          resizeMode="contain"
        />
      )}
      {error != null && (
        <Text testID="error" style={styles.error}>
          {error}
        </Text>
      )}
      <View style={styles.buttons}>
        <Button title="Camera" onPress={() => scan(false)} />
        <Button title="Gallery" onPress={() => scan(true)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 48,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    padding: 16,
  },
  image: {
    flex: 1,
  },
  error: {
    color: 'crimson',
    padding: 16,
  },
  buttons: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    padding: 24,
  },
});
