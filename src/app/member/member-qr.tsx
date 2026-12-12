"use client";
import { QRCodeSVG } from "qrcode.react";

export const MemberQR = ({ value }: { value: string }) => <QRCodeSVG value={value} size={84} fgColor="#0f172a" />;
