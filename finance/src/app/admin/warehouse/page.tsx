'use client';

import React, { useEffect, useState } from 'react';
import {
  Table,
  Button,
  Space,
  Input,
  Drawer,
  Form,
  Tag,
  App,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  EditOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';

interface Warehouse {
  id: number;
  name: string;
  createdAt?: string;
  goodsCount?: number;
  requestCount?: number;
  unused?: boolean;
}

export default function WarehousePage() {
  const { modal, message } = App.useApp();
  const [form] = Form.useForm();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<Warehouse | null>(null);

  const apiBase = process.env.NEXT_PUBLIC_API_URL;

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/ware`);
      const result = await res.json();
      if (result.success) {
        setWarehouses(result.data || []);
      } else {
        message.error(result.message || 'Агуулах ачаалахад алдаа гарлаа');
      }
    } catch (error) {
      console.error('Error fetching warehouses:', error);
      message.error('Агуулах ачаалахад алдаа гарлаа');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Агуулах';
    fetchData();
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setDrawerOpen(true);
  };

  const openEdit = (record: Warehouse) => {
    setEditing(record);
    form.setFieldsValue({ name: record.name });
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditing(null);
    form.resetFields();
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      const url = editing
        ? `${apiBase}/api/ware/${editing.id}`
        : `${apiBase}/api/ware`;
      const res = await fetch(url, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: values.name.trim() }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || result.success === false) {
        message.error(result.message || 'Хадгалахад алдаа гарлаа');
        return;
      }
      message.success(editing ? 'Агуулах шинэчлэгдлээ' : 'Агуулах үүслээ');
      closeDrawer();
      await fetchData();
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      message.error('Хадгалахад алдаа гарлаа');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (record: Warehouse) => {
    const unused = record.unused !== false && !record.goodsCount && !record.requestCount;
    if (!unused) {
      message.warning(
        'Энэ агуулах ашиглагдаж байна. Бараа эсвэл хүсэлттэй агуулахаа устгах боломжгүй.'
      );
      return;
    }

    modal.confirm({
      title: 'Агуулах устгах уу?',
      icon: <ExclamationCircleOutlined />,
      content: `"${record.name}" устгагдана. Энэ үйлдлийг буцаах боломжгүй.`,
      okText: 'Устгах',
      okType: 'danger',
      cancelText: 'Болих',
      onOk: async () => {
        const res = await fetch(`${apiBase}/api/ware/${record.id}`, {
          method: 'DELETE',
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json.success === false) {
          message.error(json.message || 'Устгахад алдаа гарлаа');
          throw new Error(json.message || 'Delete failed');
        }
        message.success('Агуулах устгагдлаа');
        await fetchData();
      },
    });
  };

  const columns: ColumnsType<Warehouse> = [
    {
      title: 'Үүссэн огноо',
      dataIndex: 'createdAt',
      render: (text: string) =>
        text ? dayjs(text).format('YYYY-MM-DD HH:mm') : '—',
    },
    {
      title: 'Нэр',
      dataIndex: 'name',
      render: (name: string, record) => (
        <Space>
          <span>{name}</span>
          {record.unused ? (
            <Tag color="default">Ашиглагдаагүй</Tag>
          ) : (
            <Tag color="blue">
              {(record.goodsCount || 0) + (record.requestCount || 0)} бараа/хүсэлт
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: 'Үйлдэл',
      key: 'actions',
      width: 200,
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => openEdit(record)}
          >
            Засах
          </Button>
          <Button
            type="link"
            danger
            icon={<DeleteOutlined />}
            disabled={!record.unused}
            onClick={() => handleDelete(record)}
          >
            Устгах
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ paddingBottom: 40 }}>
      <h1 style={{ marginBottom: 24 }}>Агуулах</h1>

      <Space style={{ marginBottom: 16 }} wrap>
        <Button type="primary" onClick={openCreate}>
          + Агуулах үүсгэх
        </Button>
      </Space>

      <Table
        columns={columns}
        dataSource={warehouses}
        rowKey="id"
        loading={loading}
        pagination={{
          position: ['topRight'],
          showSizeChanger: true,
        }}
      />

      <Drawer
        title={editing ? 'Агуулах засах' : 'Агуулах үүсгэх'}
        placement="right"
        open={drawerOpen}
        onClose={closeDrawer}
        width={400}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            label="Агуулахын нэр"
            name="name"
            rules={[{ required: true, message: 'Агуулахын нэр оруулна уу' }]}
          >
            <Input placeholder="Нэр оруулах" />
          </Form.Item>
          <Form.Item>
            <Button type="primary" onClick={handleSave} loading={saving} block>
              {editing ? 'Хадгалах' : 'Үүсгэх'}
            </Button>
          </Form.Item>
        </Form>
      </Drawer>
    </div>
  );
}
