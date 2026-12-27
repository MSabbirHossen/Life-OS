import 'dotenv/config';
import mongoose from 'mongoose';

const testConnect = async () => {
  try {
    // Never print credentials.
    console.log('Connecting to:', String(process.env.MONGODB_URI).replace(/\/\/[^@/]*@/, '//***:***@'));
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log('SUCCESS! Host:', conn.connection.host);
    await mongoose.disconnect();
  } catch (err) {
    console.error('CONNECT ERROR:', err);
  }
};

testConnect();
